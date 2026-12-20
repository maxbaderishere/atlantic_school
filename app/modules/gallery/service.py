"""The gallery: sending a project, the check by an admin, and what everyone sees."""

import logging
from collections.abc import Sequence
from datetime import UTC, datetime
from typing import Any

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm.exc import StaleDataError

from app.core.exceptions import GalleryEntryChangedError, GalleryEntryNotFoundError
from app.modules.gallery.models import GalleryEntryModel, GalleryStatus
from app.modules.gallery.repository import GalleryRepository
from app.modules.gallery.schemas import (
    GalleryCard,
    GalleryEntry,
    GallerySubmission,
    ReviewBody,
    ReviewedEntry,
    photo_type,
)
from app.modules.projects.service import ProjectService
from app.modules.users.roles import Actor
from app.modules.users.service import UserService

logger = logging.getLogger(__name__)

_NOT_FOUND = "No such project in the gallery"
_CHANGED = "The project in the gallery has changed: look at its latest version"


class GalleryService:
    """The gallery as one signed-in user sees and changes it. Commits its own changes.

    An entry that is not approved is "not found" for everyone but its author and the admins.
    Who may call ``in_status`` and ``review`` is checked by their endpoints (``AdminDep``).
    """

    def __init__(self, session: AsyncSession, actor: Actor) -> None:
        """Store the session and the user.

        Args:
            session: The request's database session.
            actor: Who asks, with the role the database has now.
        """
        self._session = session
        self._actor = actor
        self._entries = GalleryRepository(session)
        self._projects = ProjectService(session, actor.id)
        self._users = UserService(session)

    async def published(self, limit: int, offset: int) -> list[GalleryCard]:
        """Return a page of the approved projects, the latest approved first."""
        entries = await self._entries.in_status("approved", limit, offset)
        nicks = await self._nicks(entries)
        return [GalleryCard.model_validate(_card(entry, nicks)) for entry in entries]

    async def open(self, entry_id: int) -> GalleryEntry:
        """Return an entry with its program.

        Raises:
            GalleryEntryNotFoundError: No such entry, or the user may not see it.
        """
        entry = self._visible(await self._entries.get(entry_id, with_data=True))
        return GalleryEntry.model_validate(_card(entry, await self._nicks([entry])) | {"data": entry.data})

    async def photo(self, entry_id: int) -> tuple[bytes, str]:
        """Return the picture of an entry and its media type.

        Raises:
            GalleryEntryNotFoundError: No such entry, the user may not see it, or it has no picture.
        """
        entry = self._visible(await self._entries.get(entry_id, with_photo=True))
        if entry.photo is None or entry.photo_type is None:
            raise GalleryEntryNotFoundError(_NOT_FOUND)
        return entry.photo, entry.photo_type

    async def mine(self) -> list[ReviewedEntry]:
        """Return what the user sent, in every status, the latest sent first."""
        return await self._reviewed(await self._entries.of_author(self._actor.id))

    async def submit(self, project_id: int, body: GallerySubmission) -> ReviewedEntry:
        """Send the user's project, as it is saved now, to the check.

        A project sent before replaces its entry, which leaves the gallery until the new version
        is approved.

        Raises:
            ProjectNotFoundError: The user has no project with this id.
            GalleryEntryChangedError: The same project was sent or checked at the same moment.
        """
        project = await self._projects.get(project_id)
        entry = await self._entries.of_project(self._actor.id, project_id)
        if entry is None:
            entry = GalleryEntryModel(project_id=project.id, author_id=self._actor.id)
            self._entries.add(entry)
        entry.language = project.language
        entry.data = project.data
        entry.title = body.title
        entry.description = body.description
        if "photo" in body.model_fields_set:
            entry.photo = body.photo
            entry.photo_type = None if body.photo is None else photo_type(body.photo)
        entry.status = "pending"
        entry.note = None
        entry.submitted_at = datetime.now(UTC)
        entry.reviewed_at = None
        entry.reviewed_by = None
        await self._commit()
        return (await self._reviewed([entry]))[0]

    async def withdraw(self, project_id: int) -> None:
        """Take the user's project out of the gallery or of the queue; the project itself stays.

        Raises:
            GalleryEntryNotFoundError: The user did not send this project.
            GalleryEntryChangedError: It was sent again or checked at the same moment.
        """
        entry = await self._entries.of_project(self._actor.id, project_id)
        if entry is None:
            raise GalleryEntryNotFoundError(_NOT_FOUND)
        await self._entries.delete(entry)
        await self._commit()

    async def in_status(self, status: GalleryStatus, limit: int, offset: int) -> list[ReviewedEntry]:
        """Return a page of everyone's entries in this status, for the admin."""
        return await self._reviewed(await self._entries.in_status(status, limit, offset))

    async def review(self, entry_id: int, body: ReviewBody) -> ReviewedEntry:
        """Approve or reject an entry; a decision may be changed later.

        Raises:
            GalleryEntryNotFoundError: No such entry.
            GalleryEntryChangedError: The author sent a new version, or another admin decided,
                since ``revision``.
        """
        entry = await self._entries.get(entry_id)
        if entry is None:
            raise GalleryEntryNotFoundError(_NOT_FOUND)
        if entry.revision != body.revision:
            raise GalleryEntryChangedError(_CHANGED)
        entry.status = body.status
        entry.note = (body.note or None) if body.status == "rejected" else None
        entry.reviewed_at = datetime.now(UTC)
        entry.reviewed_by = self._actor.id
        await self._commit()
        logger.info("Gallery entry %s is %s by user %s", entry.id, entry.status, self._actor.id)
        return (await self._reviewed([entry]))[0]

    def _visible(self, entry: GalleryEntryModel | None) -> GalleryEntryModel:
        if entry is not None and (
            entry.status == "approved" or entry.author_id == self._actor.id or self._actor.role == "admin"
        ):
            return entry
        raise GalleryEntryNotFoundError(_NOT_FOUND)

    async def _reviewed(self, entries: Sequence[GalleryEntryModel]) -> list[ReviewedEntry]:
        nicks = await self._nicks(entries)
        return [
            ReviewedEntry.model_validate(
                _card(entry, nicks)
                | {
                    "project_id": entry.project_id,
                    "status": entry.status,
                    "note": entry.note,
                    "revision": entry.revision,
                }
            )
            for entry in entries
        ]

    async def _nicks(self, entries: Sequence[GalleryEntryModel]) -> dict[int, str]:
        authors = await self._users.get_many({entry.author_id for entry in entries})
        return {author.id: author.mc_nick for author in authors}

    async def _commit(self) -> None:
        try:
            await self._session.commit()
        except (IntegrityError, StaleDataError) as err:
            await self._session.rollback()
            raise GalleryEntryChangedError(_CHANGED) from err


def _card(entry: GalleryEntryModel, nicks: dict[int, str]) -> dict[str, Any]:
    return {
        "id": entry.id,
        "title": entry.title,
        "description": entry.description,
        "language": entry.language,
        "author_nick": nicks[entry.author_id],
        "has_photo": entry.photo_type is not None,
        "submitted_at": entry.submitted_at,
    }
