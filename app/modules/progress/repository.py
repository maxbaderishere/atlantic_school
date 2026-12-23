"""The progress of lessons in the database."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.progress.models import LessonProgressModel


class ProgressRepository:
    """Reads and adds rows of progress. Never commits."""

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: The request's database session.
        """
        self._session = session

    async def of(self, user_id: int) -> list[LessonProgressModel]:
        """Return the user's rows, in no particular order."""
        query = select(LessonProgressModel).where(LessonProgressModel.user_id == user_id)
        return list((await self._session.execute(query)).scalars().all())

    def add(self, row: LessonProgressModel) -> None:
        """Add a new row; it is written with the commit."""
        self._session.add(row)
