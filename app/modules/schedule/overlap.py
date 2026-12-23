"""Who is busy when: the one place that decides whether lessons overlap."""

from collections.abc import Collection, Sequence
from dataclasses import dataclass, field
from datetime import datetime
from typing import Literal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ConflictPerson, ScheduleConflictItem
from app.core.exceptions import ScheduleConflictError
from app.modules.schedule.models import GroupMemberModel, LessonModel, LessonParticipantModel
from app.modules.users.service import UserService

MAX_REPORTED_CONFLICTS = 20
"""Most conflicts an error lists."""


@dataclass(frozen=True, slots=True)
class Check:
    """Lessons that would be added or moved, and the people who would be in them.

    Attributes:
        windows: Start and end (aware) of each such lesson; the ends are not part of the lesson.
        teacher_id: The teacher who would teach all of them, or None to leave teachers out.
        student_ids: The students who would attend all of them.
        ignore: Existing lessons that do not count: the one being moved, the ones being handed over.
        among_themselves: Also look for windows that clash with each other (lessons that already exist
            and that these people would all be given): each such window is reported as busy.
    """

    windows: Sequence[tuple[datetime, datetime]]
    teacher_id: int | None = None
    student_ids: Collection[int] = ()
    ignore: Collection[int] = field(default_factory=tuple)
    among_themselves: bool = False


@dataclass(frozen=True, slots=True)
class Busy:
    """A person who is already in a lesson at the time.

    Attributes:
        who: ``teacher`` or ``student``.
        person_id: The busy person.
        starts_at: Start of the existing lesson.
        ends_at: End of the existing lesson.
    """

    who: Literal["teacher", "student"]
    person_id: int
    starts_at: datetime
    ends_at: datetime

    def sort_key(self) -> tuple[datetime, int, int, datetime]:
        """Order by time, then teachers before students, then by person."""
        return self.starts_at, 0 if self.who == "teacher" else 1, self.person_id, self.ends_at


class OverlapChecker:
    """Finds the people a lesson would clash with.

    A teacher is busy in every planned or conducted lesson he teaches. A student is busy in the lessons
    whose students are fixed (``participants_fixed``: conducted, or ended while the group changed) that he
    is recorded in, and in the planned lessons that still follow the group of which he is a member now.
    Cancelled lessons count for nobody.
    Intervals are half open: a lesson that starts when another ends does not overlap it.
    """

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: The request's database session.
        """
        self._session = session
        self._users = UserService(session)

    async def ensure_free(self, *checks: Check) -> None:
        """Raise if anyone of any check is busy in any of its windows.

        Raises:
            ScheduleConflictError: Lists the busy people with the times of their existing lessons,
                by time, at most 20. It names only people the checks mention, never a group or a lesson.
        """
        busy: set[Busy] = set()
        for check in checks:
            busy |= await self._busy(check)
        if not busy:
            return
        shown = sorted(busy, key=Busy.sort_key)[:MAX_REPORTED_CONFLICTS]
        people = {user.id: user for user in await self._users.get_many({b.person_id for b in shown})}
        raise ScheduleConflictError(
            [
                ScheduleConflictItem(
                    who=b.who,
                    person=ConflictPerson(
                        id=b.person_id,
                        name=people[b.person_id].name,
                        mc_nick=people[b.person_id].mc_nick,
                        username=people[b.person_id].username,
                    ),
                    starts_at=b.starts_at,
                    ends_at=b.ends_at,
                )
                for b in shown
            ]
        )

    async def _busy(self, check: Check) -> set[Busy]:
        if not check.windows:
            return set()
        first = min(start for start, _ in check.windows)
        last = max(end for _, end in check.windows)
        in_range = (LessonModel.starts_at < last, LessonModel.ends_at > first)
        not_ignored = () if not check.ignore else (LessonModel.id.not_in(set(check.ignore)),)
        found: set[Busy] = set()
        people: list[tuple[Literal["teacher", "student"], int]] = []
        if check.teacher_id is not None:
            people.append(("teacher", check.teacher_id))
        people.extend(("student", student_id) for student_id in check.student_ids)
        if check.among_themselves:
            for i, (start, end) in enumerate(check.windows):
                if any(
                    start < other_end and end > other_start
                    for j, (other_start, other_end) in enumerate(check.windows)
                    if j != i
                ):
                    found.update(Busy(who, person_id, start, end) for who, person_id in people)

        def add(
            who: Literal["teacher", "student"], person_id: int, starts_at: datetime, ends_at: datetime
        ) -> None:
            if any(starts_at < end and ends_at > start for start, end in check.windows):
                found.add(Busy(who, person_id, starts_at, ends_at))

        if check.teacher_id is not None:
            rows = await self._session.execute(
                select(LessonModel.starts_at, LessonModel.ends_at).where(
                    LessonModel.teacher_id == check.teacher_id,
                    LessonModel.status != "cancelled",
                    *in_range,
                    *not_ignored,
                ),
            )
            for starts_at, ends_at in rows.all():
                add("teacher", check.teacher_id, starts_at, ends_at)
        if check.student_ids:
            students = set(check.student_ids)
            planned = await self._session.execute(
                select(GroupMemberModel.student_id, LessonModel.starts_at, LessonModel.ends_at)
                .join(LessonModel, LessonModel.group_id == GroupMemberModel.group_id)
                .where(
                    GroupMemberModel.student_id.in_(students),
                    LessonModel.status == "planned",
                    LessonModel.participants_fixed.is_(False),
                    *in_range,
                    *not_ignored,
                ),
            )
            conducted = await self._session.execute(
                select(LessonParticipantModel.student_id, LessonModel.starts_at, LessonModel.ends_at)
                .join(LessonModel, LessonModel.id == LessonParticipantModel.lesson_id)
                .where(
                    LessonParticipantModel.student_id.in_(students),
                    LessonModel.status != "cancelled",
                    LessonModel.participants_fixed.is_(True),
                    *in_range,
                    *not_ignored,
                ),
            )
            for student_id, starts_at, ends_at in [*planned.all(), *conducted.all()]:
                add("student", student_id, starts_at, ends_at)
        return found
