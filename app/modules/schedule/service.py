"""Groups: who teaches them, who studies in them, and who holds which role because of them."""

import logging
from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import (
    GroupHasLessonsError,
    GroupNameTakenError,
    GroupNotFoundError,
    IndividualGroupFullError,
    PersonNotFoundError,
    WrongRoleError,
)
from app.modules.balance.models import LessonKind
from app.modules.schedule.lesson_members import LessonMembers
from app.modules.schedule.lesson_repository import LessonRepository
from app.modules.schedule.lock import ScheduleLock
from app.modules.schedule.models import GroupModel, LessonModel
from app.modules.schedule.overlap import Check, OverlapChecker
from app.modules.schedule.repository import GroupRepository
from app.modules.schedule.schemas import Group, GroupCreate, GroupUpdate
from app.modules.users.models import UserModel
from app.modules.users.roles import STAFF_ROLES, Actor
from app.modules.users.schemas import PersonRef
from app.modules.users.service import UserService, sort_people

logger = logging.getLogger(__name__)


@dataclass(frozen=True, slots=True)
class RoleHold:
    """What keeps a person from getting a role.

    Attributes:
        groups: Names of the groups that hold it.
        lessons: How many planned lessons that have not ended hold it.
    """

    groups: list[str]
    lessons: int

    def __bool__(self) -> bool:
        """Whether anything holds the role."""
        return bool(self.groups) or self.lessons > 0


class GroupService:
    """Groups of students. Commits its own changes.

    The rules of who holds a role live here (``role_holds``): a teacher holds the groups
    he teaches and the planned lessons that have not ended, a student holds the groups he is a member of.
    Every write takes the schedule lock first and reads the people afresh (``lock_schedule``).
    """

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: The request's database session.
        """
        self._session = session
        self._groups = GroupRepository(session)
        self._lessons = LessonRepository(session)
        self._overlap = OverlapChecker(session)
        self._members = LessonMembers(session)
        self._users = UserService(session)

    @staticmethod
    def _now() -> datetime:
        return datetime.now(UTC)

    async def lock_schedule(self) -> None:
        """Take the schedule lock until the end of the transaction: the checks that follow run one request at a time.

        Whoever calls this reads the rows he checks afterwards, not before: objects the session
        loaded earlier may be stale (``UserService.reload_actor`` and ``refresh`` read them again).
        """
        await ScheduleLock.acquire(self._session)

    async def list_for(self, actor: Actor) -> list[Group]:
        """Return the groups the actor may see: a teacher his own, an admin all of them."""
        teacher_id = None if actor.role == "admin" else actor.id
        return await self._views(await self._groups.find(teacher_id))

    async def create(self, actor: Actor, body: GroupCreate) -> Group:
        """Create a group.

        Raises:
            PersonNotFoundError: The teacher or a student does not exist or is disabled.
            WrongRoleError: The teacher is a student, or a member is not a student.
            IndividualGroupFullError: More than one student for an individual group.
            GroupNameTakenError: Another group has this name, also when it was taken a moment ago.
        """
        await self._begin(actor)
        member_ids = set(body.member_ids)
        await self._check_people(body.teacher_id, member_ids)
        self._check_size(body.kind, len(member_ids))
        try:
            group = await self._groups.add(body.name, body.teacher_id, body.kind)
            await self._groups.set_members(group.id, member_ids)
            await self._session.commit()
        except IntegrityError as err:
            await self._session.rollback()
            raise GroupNameTakenError("A group with this name already exists") from err
        logger.info("Group %s created by user %s", group.id, actor.id)
        return (await self._views([group]))[0]

    async def update(self, actor: Actor, group_id: int, body: GroupUpdate) -> Group:
        """Change the name, the teacher, the students and the kind of a group.

        Raises:
            GroupNotFoundError: No such group.
            PersonNotFoundError: The new teacher or a student does not exist or is disabled.
            WrongRoleError: The new teacher is a student, or a member is not a student.
            IndividualGroupFullError: The group would be individual with more than one student.
            GroupNameTakenError: Another group has the new name.
            ScheduleConflictError: A new student or the new teacher is busy at the time of one of the
                group's planned lessons that have not ended.
        """
        await self._begin(actor)
        group = await self._get(group_id)
        member_ids = None if body.member_ids is None else set(body.member_ids)
        # People who stay are accepted as they are (a student may have been disabled since he joined);
        # only those who join now, and a teacher set now, have to exist, be active and have the role.
        current_ids = set((await self._groups.members_of([group.id]))[group.id])
        added = set() if member_ids is None else member_ids - current_ids
        new_teacher = body.teacher_id if body.teacher_id not in (None, group.teacher_id) else None
        await self._check_people(new_teacher, added)
        self._check_size(body.kind or group.kind, len(current_ids if member_ids is None else member_ids))
        taken_over = await self._check_schedule(group, new_teacher, added)
        try:
            if member_ids is not None or body.kind not in (None, group.kind):
                # lessons that ended keep the old students and are charged by the old kind
                await self._members.fix_ended(group.id, self._now())
            if body.name is not None and body.name != group.name:
                group.name = body.name
            if body.kind is not None:
                group.kind = body.kind
            if new_teacher is not None:
                group.teacher_id = new_teacher
                await self._lessons.hand_over(taken_over, new_teacher)
            if member_ids is not None:
                await self._groups.set_members(group.id, member_ids)
            await self._session.commit()
        except IntegrityError as err:
            await self._session.rollback()
            raise GroupNameTakenError("A group with this name already exists") from err
        logger.info(
            "Group %s changed by user %s: %s", group.id, actor.id, ", ".join(sorted(body.model_fields_set))
        )
        return (await self._views([group]))[0]

    async def delete(self, actor: Actor, group_id: int) -> None:
        """Delete a group; its students stay.

        Raises:
            GroupNotFoundError: No such group.
            GroupHasLessonsError: The group has lessons, of any status.
        """
        await self._begin(actor)
        group = await self._get(group_id)
        if await self._lessons.count_of_group(group.id):
            raise GroupHasLessonsError("The group has lessons")
        await self._groups.delete(group)
        await self._session.commit()
        logger.info("Group %s deleted by user %s", group_id, actor.id)

    async def role_holds(self, user_id: int, new_role: str) -> RoleHold:
        """Return what keeps the user from getting this role.

        A new student must teach no groups and no planned lesson that has not ended. A new teacher
        or admin must be a member of no group, because only students are members.
        """
        if new_role == "student":
            lessons = await self._lessons.count_planned_ahead_of_teacher(user_id, self._now())
            return RoleHold(await self._groups.names_taught_by(user_id), lessons)
        return RoleHold(await self._groups.names_with_member(user_id), 0)

    async def _begin(self, actor: Actor) -> None:
        """Take the schedule lock, then check the actor is still an admin: he may have been dismissed meanwhile."""
        await self.lock_schedule()
        await self._users.reload_actor(actor, {"admin"})

    async def _check_schedule(
        self, group: GroupModel, new_teacher: int | None, added: set[int]
    ) -> list[LessonModel]:
        """Check the change against the group's planned lessons that have not ended.

        New students must be free at the time of every such lesson, and those lessons must not clash with
        each other (a group without students may have lessons of several teachers at once); the new teacher
        must be free at the time of the lessons he takes over, which are those of the old teacher (a
        substitute's stay his), and they must not clash with each other either.

        Returns:
            The lessons the new teacher takes over; empty when the teacher stays.

        Raises:
            ScheduleConflictError: Someone is busy.
        """
        if not added and new_teacher is None:
            return []
        ahead = await self._lessons.planned_ahead_of_group(group.id, self._now())
        taken_over = [
            lesson for lesson in ahead if new_teacher is not None and lesson.teacher_id == group.teacher_id
        ]
        checks = [
            Check(
                [(lesson.starts_at, lesson.ends_at) for lesson in ahead],
                student_ids=added,
                among_themselves=True,
            )
        ]
        if new_teacher is not None:
            checks.append(
                Check(
                    [(lesson.starts_at, lesson.ends_at) for lesson in taken_over],
                    new_teacher,
                    ignore=[lesson.id for lesson in taken_over],
                    among_themselves=True,
                )
            )
        await self._overlap.ensure_free(*checks)
        return taken_over

    async def _get(self, group_id: int) -> GroupModel:
        group = await self._groups.get(group_id)
        if group is None:
            raise GroupNotFoundError("No such group")
        return group

    async def _check_people(self, teacher_id: int | None, student_ids: set[int]) -> None:
        """Check the people of a group: all exist and are active, then the teacher is staff and the rest students."""
        wanted = student_ids | ({teacher_id} if teacher_id is not None else set())
        found = {user.id: user for user in await self._users.get_many(wanted)}
        if any(person_id not in found or not found[person_id].is_active for person_id in wanted):
            raise PersonNotFoundError("No such person")
        if teacher_id is not None and found[teacher_id].role not in STAFF_ROLES:
            raise WrongRoleError("The teacher of a group must be a teacher or an admin")
        if any(found[student_id].role != "student" for student_id in student_ids):
            raise WrongRoleError("Only students can be members of a group")

    @staticmethod
    def _check_size(kind: LessonKind, members: int) -> None:
        """Check that a group of this kind may have this many students."""
        if kind == "individual" and members > 1:
            raise IndividualGroupFullError("An individual group has at most one student")

    async def _views(self, groups: list[GroupModel]) -> list[Group]:
        member_ids = await self._groups.members_of([group.id for group in groups])
        wanted = {group.teacher_id for group in groups} | {s for ids in member_ids.values() for s in ids}
        people: dict[int, UserModel] = {user.id: user for user in await self._users.get_many(wanted)}
        return [
            Group(
                id=group.id,
                name=group.name,
                teacher=PersonRef.model_validate(people[group.teacher_id]),
                members=[
                    PersonRef.model_validate(student)
                    for student in sort_people(people[s] for s in member_ids[group.id])
                ],
                kind=group.kind,
            )
            for group in groups
        ]
