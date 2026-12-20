"""Table of the gallery entries."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import undefer

from app.modules.gallery.models import GalleryEntryModel, GalleryStatus


class GalleryRepository:
    """Reads and changes the gallery entries."""

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: The request's database session.
        """
        self._session = session

    async def get(
        self,
        entry_id: int,
        *,
        with_data: bool = False,
        with_photo: bool = False,
    ) -> GalleryEntryModel | None:
        """Return the entry with this id, or None.

        Args:
            entry_id: The entry's id.
            with_data: Load the program too.
            with_photo: Load the picture too.
        """
        query = select(GalleryEntryModel).where(GalleryEntryModel.id == entry_id)
        if with_data:
            query = query.options(undefer(GalleryEntryModel.data))
        if with_photo:
            query = query.options(undefer(GalleryEntryModel.photo))
        return await self._session.scalar(query)

    async def of_project(self, author_id: int, project_id: int) -> GalleryEntryModel | None:
        """Return the author's entry made from this project, or None."""
        return await self._session.scalar(
            select(GalleryEntryModel).where(
                GalleryEntryModel.project_id == project_id,
                GalleryEntryModel.author_id == author_id,
            )
        )

    async def of_author(self, author_id: int) -> list[GalleryEntryModel]:
        """Return the author's entries, the latest sent first."""
        query = select(GalleryEntryModel).where(GalleryEntryModel.author_id == author_id)
        query = query.order_by(GalleryEntryModel.submitted_at.desc(), GalleryEntryModel.id.desc())
        return list((await self._session.scalars(query)).all())

    async def in_status(self, status: GalleryStatus, limit: int, offset: int) -> list[GalleryEntryModel]:
        """Return a page of the entries in this status.

        The ones that wait come from the longest waiting, the decided ones from the latest decision.
        """
        order = (
            (GalleryEntryModel.submitted_at, GalleryEntryModel.id)
            if status == "pending"
            else (GalleryEntryModel.reviewed_at.desc(), GalleryEntryModel.id.desc())
        )
        query = select(GalleryEntryModel).where(GalleryEntryModel.status == status).order_by(*order)
        return list((await self._session.scalars(query.limit(limit).offset(offset))).all())

    def add(self, entry: GalleryEntryModel) -> None:
        """Add an entry; it gets its id when the session flushes."""
        self._session.add(entry)

    async def delete(self, entry: GalleryEntryModel) -> None:
        """Remove the entry."""
        await self._session.delete(entry)
