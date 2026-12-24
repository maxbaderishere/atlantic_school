"""Managing users: creating them and changing passwords."""

import re
from collections.abc import Collection, Iterable, Mapping
from datetime import UTC, datetime
from typing import Any

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AuthenticationError, ForbiddenError, UserExistsError
from app.modules.auth.passwords import MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, hash_password
from app.modules.auth.refresh_token_repository import RefreshTokenRepository
from app.modules.auth.tokens import NICK_PATTERN
from app.modules.users.models import Avatar, UserModel
from app.modules.users.repository import UserRepository
from app.modules.users.roles import Actor, Role

USERNAME_PATTERN = re.compile(r"[a-z0-9_.-]{3,32}")
"""A login: 3 to 32 lower-case letters, digits, ``_``, ``.`` or ``-``."""

PROFILE_FIELDS = frozenset({"name", "birth_date", "gender"})
"""What a user changes in the own profile without the password."""


def normalize_username(username: str) -> str:
    """Return the login as stored: stripped and in lower case."""
    return username.strip().lower()


def sort_people[P: UserModel](people: Iterable[P]) -> list[P]:
    """Sort people by name, or by nick when they have no name, ignoring letter case."""
    return sorted(people, key=lambda person: (person.name or person.mc_nick).lower())


def _check_password(password: str) -> None:
    if len(password) < MIN_PASSWORD_LENGTH:
        raise ValueError(f"password must have at least {MIN_PASSWORD_LENGTH} characters")
    if len(password) > MAX_PASSWORD_LENGTH:
        raise ValueError(f"password must have at most {MAX_PASSWORD_LENGTH} characters")


class UserService:
    """Creates users and changes their passwords. Commits its own changes."""

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: A database session.
        """
        self._session = session
        self._users = UserRepository(session)
        self._refresh_tokens = RefreshTokenRepository(session)

    async def create_user(self, username: str, password: str, mc_nick: str) -> UserModel:
        """Add a user who can sign in.

        Raises:
            ValueError: The login, password or nick is not valid.
            UserExistsError: The login or the nick is taken.
        """
        username = normalize_username(username)
        if not USERNAME_PATTERN.fullmatch(username):
            raise ValueError(f"'{username}' is not a valid login (3-32 of a-z, 0-9, _ . -)")
        _check_password(password)
        if not NICK_PATTERN.fullmatch(mc_nick):
            raise ValueError(f"'{mc_nick}' is not a Minecraft nick (3-16 letters, digits or _)")
        if await self._users.username_taken(username):
            raise UserExistsError("This login is already taken", code="username_taken")
        if await self._users.nick_taken(mc_nick):
            raise UserExistsError("This Minecraft nick is already taken", code="nick_taken")

        try:
            user = await self._users.add(username, hash_password(password), mc_nick)
        except IntegrityError as err:
            # Someone took the login or nick between the check and the insert
            await self._session.rollback()
            raise UserExistsError("This login or Minecraft nick is already taken", code="taken") from err
        await self._session.commit()
        return user

    async def set_avatar(self, user_id: int, avatar: Avatar) -> None:
        """Save an active user's school icon without changing the Minecraft identity."""
        user = await self._users.get_for_update(user_id)
        if user is None or not user.is_active:
            raise AuthenticationError("User is disabled")
        user.avatar = avatar
        await self._session.commit()

    async def update_profile(self, user_id: int, changes: Mapping[str, Any]) -> UserModel:
        """Save what an active user tells about himself: some of ``PROFILE_FIELDS``.

        Args:
            user_id: The user.
            changes: New values by column, already checked; None clears one.

        Returns:
            The user as saved.

        Raises:
            AuthenticationError: The user is gone or disabled.
        """
        user = await self._users.get_for_update(user_id)
        if user is None or not user.is_active:
            raise AuthenticationError("User is disabled")
        for field in PROFILE_FIELDS & changes.keys():
            setattr(user, field, changes[field])
        await self._session.commit()
        return user

    async def set_password(self, username: str, password: str) -> None:
        """Change a user's password and end all their sign-ins.

        Raises:
            ValueError: No such user, or the password is too short.
        """
        _check_password(password)
        user = await self._users.get_by_username(normalize_username(username), for_update=True)
        if user is None:
            raise ValueError(f"no user '{username}'")
        user.password_hash = hash_password(password)
        await self._refresh_tokens.revoke_user(user.id, datetime.now(UTC))
        await self._session.commit()

    async def actor(self, user_id: int, *, refresh: bool = False) -> Actor | None:
        """Return who the user is now, from the database, or None for a missing or disabled user.

        Args:
            user_id: The user's id.
            refresh: Read the row again even if this session loaded it earlier, so a role changed
                in the meantime is seen (after the schedule lock is taken).
        """
        user = await self._users.get_active(user_id, refresh=refresh)
        return None if user is None else Actor(id=user.id, role=user.role)

    async def reload_actor(self, actor: Actor, allowed: Collection[str]) -> Actor:
        """Read who the actor is now, afresh, and check the role still allows what he is doing.

        For writes: after the schedule lock is taken, what the request began with may be out of date.

        Args:
            actor: The actor the request began with.
            allowed: The roles that may do it.

        Returns:
            The actor as the database has him now.

        Raises:
            AuthenticationError: The user is gone or disabled.
            ForbiddenError: His role is not among the allowed ones any more.
        """
        current = await self.actor(actor.id, refresh=True)
        if current is None:
            raise AuthenticationError("User is disabled")
        if current.role not in allowed:
            raise ForbiddenError("This is not allowed for your role")
        return current

    async def refresh(self, user: UserModel) -> None:
        """Read the user's row again, replacing what this session holds."""
        await self._users.refresh(user)

    async def get(self, user_id: int) -> UserModel | None:
        """Return the user with this id, or None."""
        return await self._users.get(user_id)

    async def hold(self, user_id: int) -> None:
        """Lock the user's row until the transaction ends: requests about this user take turns.

        Only PostgreSQL does it; SQLite runs one writer at a time anyway.
        """
        await self._users.get_for_update(user_id)

    async def get_by_username(self, username: str) -> UserModel | None:
        """Return the user with this login (any letter case), or None."""
        return await self._users.get_by_username(normalize_username(username))

    async def get_by_nick(self, nick: str) -> UserModel | None:
        """Return the user with this Minecraft nick (any letter case), or None."""
        return await self._users.get_by_nick(nick)

    async def get_many(self, user_ids: Iterable[int]) -> list[UserModel]:
        """Return the users with these ids that exist, in no particular order."""
        return await self._users.get_many(user_ids)

    async def people(self, role: str | None = None) -> list[UserModel]:
        """Return all users, or those with this role, sorted by name or nick, ignoring letter case."""
        return sort_people(await self._users.list_all(role))

    @staticmethod
    def set_role(user: UserModel, role: Role) -> None:
        """Change the user's role. Does not commit: the caller checks the rules and commits."""
        user.role = role

    @staticmethod
    def set_name(user: UserModel, name: str | None) -> None:
        """Change the user's real name (None clears it). Does not commit."""
        user.name = name
