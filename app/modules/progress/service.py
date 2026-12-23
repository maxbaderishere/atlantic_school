"""Keeping the progress of lessons: what arrives is added to what is there, nothing is taken away."""

from collections.abc import Iterable
from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import TooMuchProgressError
from app.modules.progress.models import LessonProgressModel
from app.modules.progress.repository import ProgressRepository
from app.modules.progress.schemas import MAX_LESSONS, MAX_STEPS, LessonProgress, LessonRecord
from app.modules.users.service import UserService


class ProgressService:
    """The progress of one user at a time; a user only ever reaches his own."""

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: The request's database session.
        """
        self._session = session
        self._progress = ProgressRepository(session)
        self._users = UserService(session)

    async def all(self, user_id: int) -> list[LessonRecord]:
        """Return the user's records, sorted by lesson id."""
        return self._records(await self._progress.of(user_id))

    async def merge(self, user_id: int, lessons: list[LessonProgress]) -> list[LessonRecord]:
        """Add what a computer has to what is kept, commit and return all of the user's records.

        Done steps are united, of two numbers of hints the bigger one stays, and a project that is
        sent replaces the known one. A record that does not change keeps its ``updated_at``.

        Raises:
            TooMuchProgressError: There would be too many lessons or too many steps in one of them;
                nothing is written.
        """
        # two requests of one user take turns, or the second would merge into what it read too early
        await self._users.hold(user_id)
        rows = {row.lesson_id: row for row in await self._progress.of(user_id)}
        if len(rows.keys() | {lesson.lesson_id for lesson in lessons}) > MAX_LESSONS:
            raise TooMuchProgressError(f"No more than {MAX_LESSONS} lessons are kept")

        now = datetime.now(UTC)
        for lesson in lessons:
            row = rows.get(lesson.lesson_id)
            steps = row.done + lesson.done if row else lesson.done
            done = list(dict.fromkeys(steps))
            hints = dict(row.hints) if row else {}
            for step, count in lesson.hints.items():
                hints[step] = max(count, hints.get(step, 0))
            if len(done) > MAX_STEPS or len(hints) > MAX_STEPS:
                raise TooMuchProgressError(f"No more than {MAX_STEPS} steps of a lesson are kept")
            project_id = lesson.project_id
            if project_id is None and row:
                project_id = row.project_id

            if row is None:
                row = rows[lesson.lesson_id] = LessonProgressModel(
                    user_id=user_id, lesson_id=lesson.lesson_id
                )
                self._progress.add(row)
            elif (row.done, row.hints, row.project_id) == (done, hints, project_id):
                continue
            row.done, row.hints, row.project_id, row.updated_at = done, hints, project_id, now

        await self._session.commit()
        return self._records(rows.values())

    @staticmethod
    def _records(rows: Iterable[LessonProgressModel]) -> list[LessonRecord]:
        # sorted here: the order of a database depends on its collation
        ordered = sorted(rows, key=lambda row: row.lesson_id)
        return [LessonRecord.model_validate(row) for row in ordered]
