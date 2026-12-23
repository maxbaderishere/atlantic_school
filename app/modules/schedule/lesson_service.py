"""Lessons: who may touch them, how they change, and who may not be in two at once."""

import logging
from collections.abc import Collection
from datetime import UTC, datetime, timedelta
from uuid import uuid4

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import (
    ForbiddenError,
    GroupNotFoundError,
    LessonClosedError,
    LessonNotConductedError,
    LessonNotFoundError,
    LessonNotStartedError,
    PersonNotFoundError,
    WrongRoleError,
)
from app.modules.balance.service import BalanceService, ChargedLesson
from app.modules.schedule.classroom_schemas import ClassroomSlot
from app.modules.schedule.lesson_members import LessonMembers
from app.modules.schedule.lesson_repository import LessonRepository
from app.modules.schedule.lesson_schemas import (
    AttendanceBody,
    CancelBody,
    FeedbackBody,
    Lesson,
    LessonCreate,
    LessonQuery,
    LessonRange,
    LessonUpdate,
    MyLesson,
    Scope,
)
from app.modules.schedule.lesson_views import LessonViews
from app.modules.schedule.lock import ScheduleLock
from app.modules.schedule.models import LessonModel
from app.modules.schedule.overlap import Check, OverlapChecker
from app.modules.schedule.repository import GroupRepository
from app.modules.users.roles import STAFF_ROLES, Actor
from app.modules.users.service import UserService

logger = logging.getLogger(__name__)
CLASSROOM_START_WINDOW = timedelta(minutes=15)
"""How far from now, either way, the start of a lesson may be for the game to open it."""


class LessonService:
    """Lessons of the schedule. Commits its own changes.

    A teacher reaches only the lessons he teaches: every lookup filters by him in the query, and a
    lesson of someone else is answered exactly like one that does not exist. An admin reaches all.
    """

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: The request's database session.
        """
        self._session = session
        self._lessons = LessonRepository(session)
        self._groups = GroupRepository(session)
        self._users = UserService(session)
        self._overlap = OverlapChecker(session)
        self._views = LessonViews(session)
        self._members = LessonMembers(session)
        self._balance = BalanceService(session)

    async def calendar(self, actor: Actor, query: LessonQuery) -> list[Lesson]:
        """Return the lessons that overlap the range, by start: a teacher's own, or an admin's all (or one teacher's).

        Raises:
            PersonNotFoundError: A teacher asks for another teacher's lessons; the same answer
                whether that person exists or not.
        """
        if actor.role == "admin":
            teacher_id = query.teacher_id
        elif query.teacher_id in (None, actor.id):
            teacher_id = actor.id
        else:
            raise PersonNotFoundError("No such person")
        return await self._views.build(await self._lessons.find(query.from_, query.to, teacher_id))

    async def of_student(self, student_id: int, within: LessonRange) -> list[MyLesson]:
        """Return the lessons the user has as a student that overlap the range, by start."""
        lessons = await self._lessons.find_of_student(within.from_, within.to, student_id)
        return await self._views.build_for_student(lessons)

    async def create(self, actor: Actor, body: LessonCreate) -> list[Lesson]:
        """Create a lesson, or a series of them; one conflict refuses all.

        Raises:
            GroupNotFoundError: No such group, or a teacher's request for a group that is not his.
            ForbiddenError: A teacher names another teacher.
            PersonNotFoundError: The named teacher does not exist or is disabled.
            WrongRoleError: The named teacher is a student.
            ScheduleConflictError: The teacher or a student is busy at one of the times.
        """
        me = await self._begin(actor)
        group = await self._groups.get(body.group_id, None if me.role == "admin" else me.id)
        if group is None:
            raise GroupNotFoundError("No such group")
        teacher_id = group.teacher_id
        if body.teacher_id is not None:
            if me.role != "admin" and body.teacher_id != me.id:
                raise ForbiddenError("Only an admin may name another teacher")
            teacher_id = body.teacher_id
            if teacher_id != group.teacher_id:
                await self._check_teacher(teacher_id)
        windows = body.windows()
        members = (await self._groups.members_of([group.id]))[group.id]
        await self._overlap.ensure_free(Check(windows, teacher_id, members))
        series_id = uuid4() if body.repeat is not None else None
        lessons = [
            LessonModel(
                group_id=group.id, teacher_id=teacher_id, starts_at=start, ends_at=end, series_id=series_id
            )
            for start, end in windows
        ]
        await self._lessons.add_all(lessons)
        await self._session.commit()
        logger.info("Lessons %s created by user %s", [lesson.id for lesson in lessons], actor.id)
        return await self._views.build(lessons)

    async def update(self, actor: Actor, lesson_id: int, body: LessonUpdate) -> Lesson:
        """Move a planned lesson and/or hand it to a substitute (admin only).

        Raises:
            LessonNotFoundError: No such lesson, or not the teacher's.
            ForbiddenError: A teacher names another teacher.
            LessonClosedError: The lesson is not planned.
            PersonNotFoundError: The substitute does not exist or is disabled.
            WrongRoleError: The substitute is a student.
            ScheduleConflictError: The teacher or a student is busy at the new time.
        """
        me = await self._begin(actor)
        lesson = await self._owned(me, lesson_id)
        if body.teacher_id is not None and me.role != "admin" and body.teacher_id != me.id:
            raise ForbiddenError("Only an admin may name another teacher")
        self._require_planned(lesson)
        now = datetime.now(UTC)
        moves = body.starts_at is not None
        if moves and lesson.ends_at <= now and me.role != "admin":
            # an ended lesson is a record of what was taught: only the group's teacher corrects its time
            group = await self._groups.get(lesson.group_id)
            if group is None or group.teacher_id != me.id:
                raise ForbiddenError(
                    "Only the teacher of the group or an admin moves a lesson that has ended"
                )
        teacher_id = body.teacher_id or lesson.teacher_id
        starts_at = body.starts_at.astimezone(UTC) if body.starts_at else lesson.starts_at
        ends_at = body.ends_at.astimezone(UTC) if body.ends_at else lesson.ends_at
        # a lesson that will be taught must have a teacher who can teach it, also when only the time moves
        if teacher_id != lesson.teacher_id or (moves and ends_at > now):
            await self._check_teacher(teacher_id)
        if (teacher_id, starts_at, ends_at) != (lesson.teacher_id, lesson.starts_at, lesson.ends_at):
            if ends_at > now:
                await self._members.release(lesson)  # it will be taught: it follows the group again
            members = await self._members.students_of(lesson)
            await self._overlap.ensure_free(
                Check([(starts_at, ends_at)], teacher_id, members, ignore=[lesson.id])
            )
            lesson.teacher_id, lesson.starts_at, lesson.ends_at = teacher_id, starts_at, ends_at
        await self._session.commit()
        logger.info(
            "Lesson %s changed by user %s: %s", lesson.id, actor.id, ", ".join(sorted(body.model_fields_set))
        )
        return (await self._views.build([lesson]))[0]

    async def cancel(self, actor: Actor, lesson_id: int, body: CancelBody) -> list[Lesson]:
        """Cancel a planned lesson, or it and the planned ones after it in its series (only the actor's own).

        Returns:
            The lessons that were cancelled.

        Raises:
            LessonNotFoundError: No such lesson, or not the teacher's.
            LessonClosedError: The lesson is not planned.
        """
        me = await self._begin(actor)
        lesson = await self._owned(me, lesson_id)
        self._require_planned(lesson)
        lessons = [lesson]
        if body.scope == "following":
            lessons += await self._lessons.following_in_series(lesson, {"planned"}, self._owner(me))
        await self._members.fix(lessons)  # a cancelled lesson keeps the students of the day it was cancelled
        for each in lessons:
            each.status = "cancelled"
        await self._session.commit()
        logger.info("Lessons %s cancelled by user %s", [each.id for each in lessons], actor.id)
        return await self._views.build(lessons)

    async def conduct(self, actor: Actor, lesson_id: int) -> Lesson:
        """Mark a planned lesson conducted after its start; the group's members become its participants for good.

        Raises:
            LessonNotFoundError: No such lesson, or not the teacher's.
            LessonClosedError: The lesson is not planned.
            LessonNotStartedError: The lesson has not started yet.
        """
        me = await self._begin(actor)
        lesson = await self._owned(me, lesson_id)
        self._require_planned(lesson)
        if datetime.now(UTC) < lesson.starts_at:
            raise LessonNotStartedError("The lesson has not started yet")
        await self._mark_conducted(lesson, me)
        return (await self._views.build([lesson]))[0]

    async def classroom_slot(self, actor: Actor) -> ClassroomSlot:
        """Return the actor's planned lesson whose start is nearest, at most fifteen minutes away either way.

        Raises:
            LessonNotFoundError: No such lesson.
        """
        now = datetime.now(UTC)
        window = CLASSROOM_START_WINDOW
        candidates = await self._lessons.find(now, now + window + timedelta(microseconds=1), actor.id)
        lesson = min(
            (each for each in candidates if each.status == "planned" and each.starts_at >= now - window),
            key=lambda each: (abs(each.starts_at - now), each.starts_at, each.id),
            default=None,
        )
        if lesson is None:
            raise LessonNotFoundError("No planned lesson within fifteen minutes of its start")
        students = await self._users.get_many(await self._members.students_of(lesson))
        return ClassroomSlot(
            id=lesson.id,
            ends_at=lesson.ends_at,
            students={s.mc_nick: str(s.public_id) for s in students if s.is_active},
        )

    async def finish_classroom(self, actor: Actor, lesson_id: int) -> None:
        """Finish a game session, including one started early. A retried finish is harmless.

        Raises:
            LessonNotFoundError: No such lesson, or the actor does not teach it.
            LessonClosedError: The lesson was cancelled.
            LessonNotStartedError: The start window has not opened yet.
        """
        me = await self._begin(actor)
        lesson = await self._lessons.get(lesson_id, me.id)
        if lesson is None:
            raise LessonNotFoundError("No such lesson")
        if lesson.status == "conducted":
            return
        self._require_planned(lesson)
        if datetime.now(UTC) < lesson.starts_at - CLASSROOM_START_WINDOW:
            raise LessonNotStartedError("The lesson has not reached its start window")
        await self._mark_conducted(lesson, me)

    async def _mark_conducted(self, lesson: LessonModel, actor: Actor) -> None:
        """Conduct the lesson and charge its students in one transaction: the only place a lesson is charged."""
        # the students and the kind of the day it ended, if the group changed since
        await self._members.fix([lesson])
        assert lesson.kind is not None
        lesson.status = "conducted"
        students = await self._members.students_of(lesson)
        await self._balance.charge_lesson(self._charged(lesson), lesson.kind, students, actor)
        await self._session.commit()
        logger.info("Lesson %s conducted, marked by user %s", lesson.id, actor.id)

    async def save_feedback(self, actor: Actor, lesson_id: int, body: FeedbackBody) -> Lesson:
        """Save the feedback of a conducted lesson, replacing what was there.

        The students read the text about the lesson, but not the notes about them. This is the one place
        feedback is written, so whatever must follow a saved feedback (a message to the students, later)
        is added here.

        Raises:
            LessonNotFoundError: No such lesson, or not the teacher's.
            LessonNotConductedError: The lesson is not conducted.
            PersonNotFoundError: A listed student did not take part in the lesson.
        """
        me = await self._begin(actor)
        lesson = await self._owned(me, lesson_id)
        if lesson.status != "conducted":
            raise LessonNotConductedError("Feedback is written on a conducted lesson")
        recorded = (await self._lessons.participants_of([lesson.id])).get(lesson.id, {})
        if any(item.student_id not in recorded for item in body.participants):
            raise PersonNotFoundError("No such person")
        lesson.feedback = body.feedback
        lesson.feedback_shared = True
        await self._lessons.write_participant_feedback(
            lesson.id, {i.student_id: i.feedback for i in body.participants}
        )
        await self._session.commit()
        logger.info("Feedback of lesson %s saved by user %s", lesson.id, actor.id)
        return (await self._views.build([lesson]))[0]

    async def mark_attendance(self, actor: Actor, lesson_id: int, body: AttendanceBody) -> Lesson:
        """Say who missed a conducted lesson, replacing what was marked before.

        An absent student gets the lesson back; one no longer marked absent is charged for it again.

        Raises:
            LessonNotFoundError: No such lesson, or not the teacher's.
            LessonNotConductedError: The lesson is not conducted.
            PersonNotFoundError: A listed student did not take part in the lesson.
        """
        me = await self._begin(actor)
        lesson = await self._owned(me, lesson_id)
        if lesson.status != "conducted":
            raise LessonNotConductedError("Attendance is marked on a conducted lesson")
        students = set(await self._members.students_of(lesson))
        absent = set(body.absent_ids)
        if not absent <= students:
            raise PersonNotFoundError("No such person")
        await self._lessons.write_attendance(lesson.id, absent)
        await self._balance.return_lesson(self._charged(lesson), absent, me)
        await self._balance.charge_again(self._charged(lesson), students - absent, me)
        await self._session.commit()
        logger.info("Attendance of lesson %s marked by user %s", lesson.id, actor.id)
        return (await self._views.build([lesson]))[0]

    async def delete(self, actor: Actor, lesson_id: int, scope: Scope) -> None:
        """Delete a lesson, or it and the later lessons of its series that are not conducted (admin only).

        A conducted lesson is given back to the students charged for it.

        Raises:
            LessonNotFoundError: No such lesson.
        """
        me = await self._begin(actor, {"admin"})
        lesson = await self._lessons.get(lesson_id)
        if lesson is None:
            raise LessonNotFoundError("No such lesson")
        doomed = [lesson]
        if scope == "following":
            doomed += await self._lessons.following_in_series(lesson, {"planned", "cancelled"}, None)
        if lesson.status == "conducted":  # the others in ``doomed`` never are
            students = await self._members.students_of(lesson)
            await self._balance.return_lesson(self._charged(lesson), students, me)
        ids = [each.id for each in doomed]
        await self._lessons.delete(ids)
        await self._session.commit()
        logger.info("Lessons %s deleted by user %s", ids, actor.id)

    async def _begin(self, actor: Actor, allowed: Collection[str] = STAFF_ROLES) -> Actor:
        """Take the schedule lock, then read the actor afresh: he may have been dismissed meanwhile.

        Every write starts here and reads the lesson only afterwards, so two writes of one lesson
        (a cancel and a conduct) take turns and the second sees what the first did.
        """
        await ScheduleLock.acquire(self._session)
        return await self._users.reload_actor(actor, allowed)

    @staticmethod
    def _owner(actor: Actor) -> int | None:
        """The teacher whose lessons the actor reaches: himself, or None (all) for an admin."""
        return None if actor.role == "admin" else actor.id

    async def _owned(self, actor: Actor, lesson_id: int) -> LessonModel:
        lesson = await self._lessons.get(lesson_id, self._owner(actor))
        if lesson is None:
            raise LessonNotFoundError("No such lesson")
        return lesson

    @staticmethod
    def _charged(lesson: LessonModel) -> ChargedLesson:
        return ChargedLesson(id=lesson.id, starts_at=lesson.starts_at)

    @staticmethod
    def _require_planned(lesson: LessonModel) -> None:
        if lesson.status != "planned":
            raise LessonClosedError("The lesson is not planned any more")

    async def _check_teacher(self, teacher_id: int) -> None:
        found = await self._users.get_many([teacher_id])
        if not found or not found[0].is_active:
            raise PersonNotFoundError("No such person")
        if found[0].role not in STAFF_ROLES:
            raise WrongRoleError("A lesson is taught by a teacher or an admin")
