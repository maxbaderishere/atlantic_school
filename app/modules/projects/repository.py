"""Projects table."""

from datetime import datetime
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.projects.models import ProjectModel


class ProjectRepository:
    """Reads and changes the projects of users."""

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: The request's database session.
        """
        self._session = session

    async def list(self, user_id: int, language: str | None = None) -> list[ProjectModel]:
        """Return the user's projects, the latest changed first.

        Args:
            user_id: Whose projects.
            language: Only the projects of this language; all when None.
        """
        query = select(ProjectModel).where(ProjectModel.user_id == user_id)
        if language is not None:
            query = query.where(ProjectModel.language == language)
        query = query.order_by(ProjectModel.updated_at.desc(), ProjectModel.id.desc())
        return list((await self._session.scalars(query)).all())

    async def get(self, user_id: int, project_id: int) -> ProjectModel | None:
        """Return the user's project with this id, or None, also when it is another user's."""
        project = await self._session.get(ProjectModel, project_id)
        return project if project is not None and project.user_id == user_id else None

    async def count(self, user_id: int) -> int:
        """How many projects the user has, in all languages."""
        query = select(func.count()).select_from(ProjectModel).where(ProjectModel.user_id == user_id)
        return (await self._session.scalar(query)) or 0

    async def name_taken(self, user_id: int, language: str, name: str, except_id: int | None = None) -> bool:
        """Whether the user has another project of this language with this name."""
        query = select(ProjectModel.id).where(
            ProjectModel.user_id == user_id,
            ProjectModel.language == language,
            ProjectModel.name == name,
        )
        if except_id is not None:
            query = query.where(ProjectModel.id != except_id)
        return (await self._session.execute(query)).first() is not None

    async def add(
        self, user_id: int, language: str, name: str, data: dict[str, Any], now: datetime
    ) -> ProjectModel:
        """Add a project; it gets its id when the session flushes.

        Returns:
            The new project.
        """
        project = ProjectModel(
            user_id=user_id,
            language=language,
            name=name,
            data=data,
            created_at=now,
            updated_at=now,
        )
        self._session.add(project)
        await self._session.flush()
        return project

    async def delete(self, project: ProjectModel) -> None:
        """Remove the project."""
        await self._session.delete(project)
