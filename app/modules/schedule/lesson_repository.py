"""Lessons and their participants in the database."""

from collections.abc import Collection, Iterable
from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import and_, delete, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.schedule.models import GroupMemberModel, LessonModel, LessonParticipantModel, LessonStatus


@dataclass(frozen=True, slots=True)
class RecordedStudent:
    """What is written about one student of a lesson.

    Attributes:
        feedback: The teacher's text about the student.
        attended: Whether the student was there.
    """

    feedback: str
    attended: bool


class LessonRepository:
    """Reads and writes lessons. Never commits.

    Methods that take ``teacher_id`` filter by it in the query itself, so a lesson of another
    teacher is never loaded.
    """

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: The request's database session.
        """
        self._session = session

    async def get(self, lesson_id: int, teacher_id: int | None = None) -> LessonModel | None:
        """Return the lesson, or None; with ``teacher_id`` only if that teacher teaches it."""
        query = (
            select(LessonModel).where(LessonModel.id == lesson_id).execution_options(populate_existing=True)
        )
        if teacher_id is not None:
            query = query.where(LessonModel.teacher_id == teacher_id)
        return (await self._session.execute(query)).scalar_one_or_none()

    async def find(
        self, range_start: datetime, range_end: datetime, teacher_id: int | None
    ) -> list[LessonModel]:
        """Return the lessons that overlap the range, by start, of all teachers or of one."""
        query = (
            select(LessonModel)
            .where(LessonModel.starts_at < range_end, LessonModel.ends_at > range_start)
            .order_by(LessonModel.starts_at, LessonModel.id)
        )
        if teacher_id is not None:
            query = query.where(LessonModel.teacher_id == teacher_id)
        return list((await self._session.execute(query)).scalars().all())

    async def find_of_student(
        self, range_start: datetime, range_end: datetime, student_id: int
    ) -> list[LessonModel]:
        """Return the student's lessons that overlap the range, by start.

        Whose lesson it is follows ``participants_fixed``: the recorded students, or the group's members now.
        """
        recorded = (
            select(LessonParticipantModel.lesson_id)
            .where(
                LessonParticipantModel.lesson_id == LessonModel.id,
                LessonParticipantModel.student_id == student_id,
            )
            .exists()
        )
        member = (
            select(GroupMemberModel.group_id)
            .where(
                GroupMemberModel.group_id == LessonModel.group_id, GroupMemberModel.student_id == student_id
            )
            .exists()
        )
        query = (
            select(LessonModel)
            .where(
                LessonModel.starts_at < range_end,
                LessonModel.ends_at > range_start,
                or_(
                    and_(LessonModel.participants_fixed.is_(True), recorded),
                    and_(LessonModel.participants_fixed.is_(False), member),
                ),
            )
            .order_by(LessonModel.starts_at, LessonModel.id)
        )
        return list((await self._session.execute(query)).scalars().all())

    async def add_all(self, lessons: list[LessonModel]) -> None:
        """Add the lessons; they get their ids."""
        self._session.add_all(lessons)
        await self._session.flush()

    async def planned_ahead_of_group(
        self, group_id: int, now: datetime, teacher_id: int | None = None
    ) -> list[LessonModel]:
        """Return the group's planned lessons that have not ended, by start; of one teacher if named."""
        query = (
            select(LessonModel)
            .where(
                LessonModel.group_id == group_id, LessonModel.status == "planned", LessonModel.ends_at > now
            )
            .order_by(LessonModel.starts_at, LessonModel.id)
        )
        if teacher_id is not None:
            query = query.where(LessonModel.teacher_id == teacher_id)
        return list((await self._session.execute(query)).scalars().all())

    async def ended_loose_of_group(self, group_id: int, now: datetime) -> list[LessonModel]:
        """Return the group's planned lessons that have ended and whose students are not fixed yet."""
        query = select(LessonModel).where(
            LessonModel.group_id == group_id,
            LessonModel.status == "planned",
            LessonModel.ends_at <= now,
            LessonModel.participants_fixed.is_(False),
        )
        return list((await self._session.execute(query)).scalars().all())

    async def delete_participants(self, lesson_ids: list[int]) -> None:
        """Delete the recorded students of these lessons."""
        await self._session.execute(
            delete(LessonParticipantModel).where(LessonParticipantModel.lesson_id.in_(lesson_ids))
        )

    async def following_in_series(
        self,
        anchor: LessonModel,
        statuses: Collection[LessonStatus],
        teacher_id: int | None,
    ) -> list[LessonModel]:
        """Return the lessons of the anchor's series that start after it and have one of the statuses.

        Args:
            anchor: The lesson the series is followed from; not in the result.
            statuses: The statuses to keep.
            teacher_id: Keep only the lessons of this teacher; None for all.
        """
        if anchor.series_id is None:
            return []
        query = (
            select(LessonModel)
            .where(
                LessonModel.series_id == anchor.series_id,
                LessonModel.id != anchor.id,
                (LessonModel.starts_at > anchor.starts_at)
                | ((LessonModel.starts_at == anchor.starts_at) & (LessonModel.id > anchor.id)),
                LessonModel.status.in_(statuses),
            )
            .order_by(LessonModel.starts_at, LessonModel.id)
        )
        if teacher_id is not None:
            query = query.where(LessonModel.teacher_id == teacher_id)
        return list((await self._session.execute(query)).scalars().all())

    async def hand_over(self, lessons: Iterable[LessonModel], teacher_id: int) -> None:
        """Make this teacher the teacher of these lessons."""
        for lesson in lessons:
            lesson.teacher_id = teacher_id
        await self._session.flush()

    async def delete(self, lesson_ids: list[int]) -> None:
        """Delete the lessons and their participants."""
        if not lesson_ids:
            return
        await self.delete_participants(lesson_ids)
        await self._session.execute(delete(LessonModel).where(LessonModel.id.in_(lesson_ids)))

    async def count_of_group(self, group_id: int) -> int:
        """Return how many lessons, of any status, the group has."""
        query = select(func.count()).select_from(LessonModel).where(LessonModel.group_id == group_id)
        return (await self._session.execute(query)).scalar_one()

    async def count_planned_ahead_of_teacher(self, teacher_id: int, now: datetime) -> int:
        """Return how many planned lessons that have not ended the teacher teaches."""
        query = (
            select(func.count())
            .select_from(LessonModel)
            .where(
                LessonModel.teacher_id == teacher_id,
                LessonModel.status == "planned",
                LessonModel.ends_at > now,
            )
        )
        return (await self._session.execute(query)).scalar_one()

    async def participants_of(self, lesson_ids: Iterable[int]) -> dict[int, dict[int, RecordedStudent]]:
        """Return, for each lesson, the recorded participants by id."""
        found: dict[int, dict[int, RecordedStudent]] = {}
        ids = set(lesson_ids)
        if ids:
            rows = await self._session.execute(
                select(
                    LessonParticipantModel.lesson_id,
                    LessonParticipantModel.student_id,
                    LessonParticipantModel.feedback,
                    LessonParticipantModel.attended,
                )
                .where(LessonParticipantModel.lesson_id.in_(ids))
                .execution_options(populate_existing=True),
            )
            for lesson_id, student_id, feedback, attended in rows.all():
                found.setdefault(lesson_id, {})[student_id] = RecordedStudent(feedback, attended)
        return found

    async def feedback_of_student(self, lesson_ids: Collection[int], student_id: int) -> dict[int, str]:
        """Return the text about this student in each of the lessons; nobody else's text is read."""
        if not lesson_ids:
            return {}
        rows = await self._session.execute(
            select(LessonParticipantModel.lesson_id, LessonParticipantModel.feedback).where(
                LessonParticipantModel.lesson_id.in_(lesson_ids),
                LessonParticipantModel.student_id == student_id,
            )
        )
        return {lesson_id: feedback for lesson_id, feedback in rows.all()}

    async def record_participants(self, lesson_id: int, student_ids: Iterable[int]) -> None:
        """Write the students who took part in the lesson."""
        self._session.add_all(
            LessonParticipantModel(lesson_id=lesson_id, student_id=s, feedback="") for s in student_ids
        )
        await self._session.flush()

    async def write_participant_feedback(self, lesson_id: int, feedback: dict[int, str]) -> None:
        """Set the feedback of every participant of the lesson: those not in ``feedback`` get an empty text."""
        rows = (
            (
                await self._session.execute(
                    select(LessonParticipantModel).where(LessonParticipantModel.lesson_id == lesson_id),
                )
            )
            .scalars()
            .all()
        )
        for row in rows:
            row.feedback = feedback.get(row.student_id, "")
        await self._session.flush()

    async def write_attendance(self, lesson_id: int, absent_ids: Collection[int]) -> None:
        """Mark these participants of the lesson absent and all the others present."""
        rows = await self._session.execute(
            select(LessonParticipantModel).where(LessonParticipantModel.lesson_id == lesson_id)
        )
        for row in rows.scalars():
            row.attended = row.student_id not in absent_ids
        await self._session.flush()
