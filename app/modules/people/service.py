"""People: names and roles, and the one place that decides whether a role may change."""

import logging
from collections.abc import Sequence

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AdminRoleError, PersonNotFoundError, RoleInUseError
from app.modules.balance.service import BalanceService
from app.modules.people.schemas import PersonUpdate
from app.modules.schedule.service import GroupService
from app.modules.users.models import UserModel
from app.modules.users.roles import Actor, Role, parse_role
from app.modules.users.schemas import Person, PersonRef
from app.modules.users.service import UserService

logger = logging.getLogger(__name__)


class PeopleService:
    """Lists people and changes their names and roles. Commits its own changes.

    Used by the site (``/api/people``) and by the command line (``set-role``): both go through
    ``_change_role``, so they obey the same rules. Only the command line may give or take admin.
    """

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: A database session.
        """
        self._session = session
        self._users = UserService(session)
        self._groups = GroupService(session)
        self._balance = BalanceService(session)

    async def people(self, role: Role | None = None) -> list[Person]:
        """Return all people, or those with this role, sorted by name or nick."""
        return await self._shown(await self._users.people(role))

    async def update(self, actor: Actor, person_id: int, body: PersonUpdate) -> Person:
        """Change a person's name and/or make or unmake a teacher.

        Raises:
            PersonNotFoundError: No such person.
            AdminRoleError: The role of an admin is in the request.
            RoleInUseError: Groups or planned lessons hold the role the person has now.
        """
        await self._groups.lock_schedule()
        await self._users.reload_actor(actor, {"admin"})
        user = await self._users.get(person_id)
        if user is None:
            raise PersonNotFoundError("No such person")
        await self._users.refresh(user)
        previous_role = user.role
        if body.role is not None:
            await self._change_role(user, body.role, by_cli=False)
        if "name" in body.model_fields_set:
            UserService.set_name(user, body.name)
        await self._session.commit()
        if "name" in body.model_fields_set:
            logger.info("Name of user %s changed by user %s", user.id, actor.id)
        if user.role != previous_role:
            logger.info(
                "Role of user %s changed from %s to %s by user %s",
                user.id,
                previous_role,
                user.role,
                actor.id,
            )
        [person] = await self._shown([user])
        return person

    async def set_role_by_username(self, username: str, role: str) -> UserModel:
        """Give a user a role from the command line: the only way to give or take admin.

        Raises:
            ValueError: No such user, or the role is unknown.
            RoleInUseError: Groups or planned lessons hold the role the user has now.
        """
        new_role = parse_role(role)
        await self._groups.lock_schedule()
        user = await self._users.get_by_username(username)
        if user is None:
            raise ValueError(f"no user '{username}'")
        await self._users.refresh(user)
        previous_role = user.role
        await self._change_role(user, new_role, by_cli=True)
        await self._session.commit()
        if user.role != previous_role:
            logger.info(
                "Role of user %s changed from %s to %s from the command line",
                user.id,
                previous_role,
                user.role,
            )
        return user

    async def _shown(self, users: Sequence[UserModel]) -> list[Person]:
        """Return the users as the admin sees them, reading the ledger once for all of them."""
        tracked = await self._balance.tracked([user.id for user in users])
        return [
            Person(
                **PersonRef.model_validate(user).model_dump(),
                role=user.role,
                is_active=user.is_active,
                balance_tracked=user.id in tracked,
            )
            for user in users
        ]

    async def _change_role(self, user: UserModel, role: Role, *, by_cli: bool) -> None:
        if user.role == role:
            return
        if user.role == "admin" and not by_cli:
            raise AdminRoleError("The role of an admin is changed only from the command line")
        held = await self._groups.role_holds(user.id, role)
        if held:
            raise RoleInUseError(held.groups, held.lessons)
        UserService.set_role(user, role)
