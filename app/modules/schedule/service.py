"""Groups: who teaches them, who studies in them, and who holds which role because of them."""

import logging
from dataclasses import dataclass

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import GroupNameTakenError, GroupNotFoundError, PersonNotFoundError, WrongRoleError
from app.modules.schedule.models import GroupModel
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
    he teaches, a student holds the groups he is a member of.
    """

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: The request's database session.
        """
        self._session = session
        self._groups = GroupRepository(session)
        self._users = UserService(session)

    async def list_for(self, actor: Actor) -> list[Group]:
        """Return the groups the actor may see: a teacher his own, an admin all of them."""
        teacher_id = None if actor.role == "admin" else actor.id
        return await self._views(await self._groups.find(teacher_id))

    async def create(self, actor: Actor, body: GroupCreate) -> Group:
        """Create a group.

        Raises:
            PersonNotFoundError: The teacher or a student does not exist or is disabled.
            WrongRoleError: The teacher is a student, or a member is not a student.
            GroupNameTakenError: Another group has this name, also when it was taken a moment ago.
        """
        member_ids = set(body.member_ids)
        await self._check_people(body.teacher_id, member_ids)
        try:
            group = await self._groups.add(body.name, body.teacher_id)
            await self._groups.set_members(group.id, member_ids)
            await self._session.commit()
        except IntegrityError as err:
            await self._session.rollback()
            raise GroupNameTakenError("A group with this name already exists") from err
        logger.info("Group %s created by user %s", group.id, actor.id)
        return (await self._views([group]))[0]

    async def update(self, actor: Actor, group_id: int, body: GroupUpdate) -> Group:
        """Change the name, the teacher and the students of a group.

        Raises:
            GroupNotFoundError: No such group.
            PersonNotFoundError: The new teacher or a student does not exist or is disabled.
            WrongRoleError: The new teacher is a student, or a member is not a student.
            GroupNameTakenError: Another group has the new name.
        """
        group = await self._get(group_id)
        member_ids = None if body.member_ids is None else set(body.member_ids)
        await self._check_people(body.teacher_id, member_ids or set())
        try:
            if body.name is not None and body.name != group.name:
                group.name = body.name
            if body.teacher_id is not None:
                group.teacher_id = body.teacher_id
            if member_ids is not None:
                await self._groups.set_members(group.id, member_ids)
            await self._session.commit()
        except IntegrityError as err:
            await self._session.rollback()
            raise GroupNameTakenError("A group with this name already exists") from err
        logger.info("Group %s changed by user %s: %s", group.id, actor.id, ", ".join(sorted(body.model_fields_set)))
        return (await self._views([group]))[0]

    async def delete(self, actor: Actor, group_id: int) -> None:
        """Delete a group; its students stay.

        Raises:
            GroupNotFoundError: No such group.
        """
        group = await self._get(group_id)
        await self._groups.delete(group)
        await self._session.commit()
        logger.info("Group %s deleted by user %s", group_id, actor.id)

    async def role_holds(self, user_id: int, new_role: str) -> RoleHold:
        """Return what keeps the user from getting this role.

        A new student must teach no groups. A new teacher or admin must be a member of none,
        because only students are members.
        """
        if new_role == "student":
            return RoleHold(await self._groups.names_taught_by(user_id), 0)
        return RoleHold(await self._groups.names_with_member(user_id), 0)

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
            )
            for group in groups
        ]
