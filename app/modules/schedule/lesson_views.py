"""Lessons as the panel shows them, built with a fixed number of queries however many there are."""

from collections.abc import Sequence

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.balance.service import BalanceService
from app.modules.schedule.lesson_repository import LessonRepository, RecordedStudent
from app.modules.schedule.lesson_schemas import GroupRef, Lesson, MyLesson, MyTeacher, Participant
from app.modules.schedule.models import LessonModel
from app.modules.schedule.repository import GroupRepository
from app.modules.users.schemas import PersonRef
from app.modules.users.service import UserService, sort_people


class LessonViews:
    """Turns lesson rows into ``Lesson`` answers: groups, people and participants are read in bulk."""

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: The request's database session.
        """
        self._groups = GroupRepository(session)
        self._lessons = LessonRepository(session)
        self._users = UserService(session)
        self._balance = BalanceService(session)

    async def build(self, lessons: Sequence[LessonModel]) -> list[Lesson]:
        """Return the lessons as answers, in the same order.

        A lesson whose students are fixed (conducted, cancelled, or over when the group changed) shows the
        students recorded then, with their feedback; any other shows the group's current members.
        Who has run out of lessons is judged by the present balance of the group's kind; for a lesson
        that is over but not marked yet, of the kind it will be charged by.
        """
        if not lessons:
            return []
        groups = {
            group.id: group for group in await self._groups.get_many(lesson.group_id for lesson in lessons)
        }
        open_groups = [lesson.group_id for lesson in lessons if not lesson.participants_fixed]
        members = await self._groups.members_of(open_groups)
        recorded = await self._lessons.participants_of(
            lesson.id for lesson in lessons if lesson.participants_fixed
        )
        students_of_all = {student for ids in members.values() for student in ids}
        students_of_all |= {student for row in recorded.values() for student in row}
        wanted = students_of_all | {lesson.teacher_id for lesson in lessons}
        people = {user.id: user for user in await self._users.get_many(wanted)}
        used_up = await self._balance.used_up(students_of_all)

        def participants(lesson: LessonModel) -> list[Participant]:
            if lesson.participants_fixed:
                students = recorded.get(lesson.id, {})
            else:
                students = dict.fromkeys(members[lesson.group_id], RecordedStudent("", attended=True))
            kind = groups[lesson.group_id].kind
            if lesson.status == "planned" and lesson.kind is not None:
                kind = lesson.kind
            return [
                Participant(
                    **PersonRef.model_validate(student).model_dump(),
                    feedback=students[student.id].feedback,
                    attended=students[student.id].attended,
                    out_of_lessons=kind in used_up.get(student.id, ()),
                )
                for student in sort_people(people[student_id] for student_id in students)
            ]

        return [
            Lesson(
                id=lesson.id,
                group=GroupRef(id=lesson.group_id, name=groups[lesson.group_id].name),
                teacher=PersonRef.model_validate(people[lesson.teacher_id]),
                participants=participants(lesson),
                starts_at=lesson.starts_at,
                ends_at=lesson.ends_at,
                series_id=lesson.series_id,
                status=lesson.status,
                feedback=lesson.feedback if lesson.status == "conducted" else "",
                feedback_shared=lesson.status == "conducted" and lesson.feedback_shared,
            )
            for lesson in lessons
        ]

    async def build_for_student(self, lessons: Sequence[LessonModel], student_id: int) -> list[MyLesson]:
        """Return the lessons as their student sees them, in the same order: no classmates.

        The feedback of a conducted lesson is included once it is shared; of the texts about students
        only the one about this student is read.
        """
        groups = {
            group.id: group for group in await self._groups.get_many(lesson.group_id for lesson in lessons)
        }
        teachers = {
            user.id: user for user in await self._users.get_many(lesson.teacher_id for lesson in lessons)
        }
        shared = {
            lesson.id: lesson.feedback
            for lesson in lessons
            if lesson.status == "conducted" and lesson.feedback_shared
        }
        mine = await self._lessons.feedback_of_student(shared, student_id)
        return [
            MyLesson(
                id=lesson.id,
                group=groups[lesson.group_id].name,
                teacher=MyTeacher.model_validate(teachers[lesson.teacher_id]),
                starts_at=lesson.starts_at,
                ends_at=lesson.ends_at,
                status=lesson.status,
                feedback=shared.get(lesson.id, ""),
                my_feedback=mine.get(lesson.id, ""),
            )
            for lesson in lessons
        ]
