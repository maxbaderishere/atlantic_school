"""Saved programs of a user: create, list, open, change, delete."""

from datetime import UTC, datetime

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm.exc import StaleDataError

from app.core.exceptions import (
    ProjectChangedError,
    ProjectFormatError,
    ProjectLimitError,
    ProjectNameTakenError,
    ProjectNotFoundError,
)
from app.modules.projects.models import ProjectModel
from app.modules.projects.repository import ProjectRepository
from app.modules.projects.schemas import ProjectCreate, ProjectLanguage, ProjectUpdate

_CHANGED = "The project was saved from another tab or device: open it again to get its latest version"

MAX_PROJECTS_PER_USER = 200
"""Most projects one user may keep, in all languages together."""


class ProjectService:
    """The projects of one user. Commits its own changes.

    Every method acts only on the user's own projects: another user's project is
    "not found".
    """

    def __init__(self, session: AsyncSession, user_id: int) -> None:
        """Store the session and the user.

        Args:
            session: The request's database session.
            user_id: Whose projects; the id from the access token.
        """
        self._session = session
        self._user_id = user_id
        self._projects = ProjectRepository(session)

    async def list(self, language: ProjectLanguage | None = None) -> list[ProjectModel]:
        """Return the user's projects, the latest changed first."""
        return await self._projects.list(self._user_id, language)

    async def get(self, project_id: int) -> ProjectModel:
        """Return the user's project.

        Raises:
            ProjectNotFoundError: The user has no project with this id.
        """
        project = await self._projects.get(self._user_id, project_id)
        if project is None:
            raise ProjectNotFoundError("No such project")
        return project

    async def create(self, body: ProjectCreate) -> ProjectModel:
        """Save a new project.

        Raises:
            ProjectLimitError: The user has as many projects as allowed.
            ProjectNameTakenError: The user has a project of this language with this name.
        """
        language = body.data.format
        if await self._projects.count(self._user_id) >= MAX_PROJECTS_PER_USER:
            raise ProjectLimitError(f"At most {MAX_PROJECTS_PER_USER} projects: delete an old one first")
        await self._check_name(language, body.name)
        try:
            project = await self._projects.add(
                self._user_id,
                language,
                body.name,
                body.data.model_dump(),
                datetime.now(UTC),
            )
        except IntegrityError as err:
            await self._session.rollback()
            raise ProjectNameTakenError("A project with this name already exists") from err
        await self._session.commit()
        return project

    async def update(self, project_id: int, body: ProjectUpdate) -> ProjectModel:
        """Rename the project and/or replace its data; its revision goes up by one.

        Raises:
            ProjectNotFoundError: The user has no project with this id.
            ProjectFormatError: The new data is of another language.
            ProjectChangedError: The new data was made from an older revision, or another
                request changed the project at the same moment.
            ProjectNameTakenError: Another project of this language has the new name.
        """
        project = await self.get(project_id)
        if body.data is not None and body.data.format != project.language:
            raise ProjectFormatError(f"This is a {project.language} project")
        if body.data is not None and body.revision != project.revision:
            raise ProjectChangedError(_CHANGED)
        if body.name is not None and body.name != project.name:
            await self._check_name(project.language, body.name, except_id=project.id)
            project.name = body.name
        if body.data is not None:
            project.data = body.data.model_dump()
        project.updated_at = datetime.now(UTC)
        try:
            await self._session.commit()
        except IntegrityError as err:
            await self._session.rollback()
            raise ProjectNameTakenError("A project with this name already exists") from err
        except StaleDataError as err:
            await self._session.rollback()
            raise ProjectChangedError(_CHANGED) from err
        return project

    async def delete(self, project_id: int) -> None:
        """Delete the project.

        Raises:
            ProjectNotFoundError: The user has no project with this id.
        """
        await self._projects.delete(await self.get(project_id))
        await self._session.commit()

    async def _check_name(self, language: str, name: str, except_id: int | None = None) -> None:
        if await self._projects.name_taken(self._user_id, language, name, except_id):
            raise ProjectNameTakenError("A project with this name already exists")
