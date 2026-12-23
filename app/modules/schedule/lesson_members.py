"""Whose lesson it is: its students and kind follow the group only while it is planned and has not ended."""

from collections.abc import Iterable
from datetime import datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.balance.models import LessonKind
from app.modules.schedule.lesson_repository import LessonRepository
from app.modules.schedule.models import LessonModel
from app.modules.schedule.repository import GroupRepository


class LessonMembers:
    """Fixes and releases the students and the kind of lessons. Never commits.

    The rule: a planned lesson that has not ended follows the group's current members and kind. Once
    it is conducted, cancelled or over, its students are the rows of ``lesson_participants``, its kind
    is its own and ``participants_fixed`` is set; later changes of the group do not touch it. Nothing
    runs when a lesson ends, so ``fix_ended`` is called before the group's members or kind change.
    ``LessonModel.participants_fixed`` is what ``LessonViews`` and ``OverlapChecker`` look at.
    """

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: The request's database session.
        """
        self._groups = GroupRepository(session)
        self._lessons = LessonRepository(session)

    async def fix(self, lessons: Iterable[LessonModel]) -> None:
        """Write the group's current members and kind as those of each lesson that is not fixed yet."""
        loose = [lesson for lesson in lessons if not lesson.participants_fixed]
        group_ids = list({lesson.group_id for lesson in loose})
        members = await self._groups.members_of(group_ids)
        kinds: dict[int, LessonKind] = {
            group.id: group.kind for group in await self._groups.get_many(group_ids)
        }
        for lesson in loose:
            lesson.kind = kinds[lesson.group_id]
            await self._lessons.record_participants(lesson.id, members[lesson.group_id])
            lesson.participants_fixed = True

    async def fix_ended(self, group_id: int, now: datetime) -> None:
        """Fix the group's planned lessons that have ended: call before its members or its kind change."""
        await self.fix(await self._lessons.ended_loose_of_group(group_id, now))

    async def release(self, lesson: LessonModel) -> None:
        """Make the lesson follow its group again (it was moved so that it ends in the future)."""
        if lesson.participants_fixed:
            await self._lessons.delete_participants([lesson.id])
            lesson.participants_fixed = False
            lesson.kind = None

    async def students_of(self, lesson: LessonModel) -> list[int]:
        """Return the ids of the lesson's students as they are now."""
        if lesson.participants_fixed:
            return list((await self._lessons.participants_of([lesson.id])).get(lesson.id, {}))
        return (await self._groups.members_of([lesson.group_id]))[lesson.group_id]
