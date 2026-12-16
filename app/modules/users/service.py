"""Managing users: creating them and changing passwords."""

import logging
import re
from datetime import UTC, datetime
from typing import cast

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import UserExistsError
from app.modules.auth.passwords import MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, hash_password
from app.modules.auth.refresh_token_repository import RefreshTokenRepository
from app.modules.auth.tokens import NICK_PATTERN
from app.modules.users.models import UserModel
from app.modules.users.repository import UserRepository
from app.modules.users.roles import ROLES, Actor, Role

logger = logging.getLogger(__name__)

USERNAME_PATTERN = re.compile(r"[a-z0-9_.-]{3,32}")
"""A login: 3 to 32 lower-case letters, digits, ``_``, ``.`` or ``-``."""


def normalize_username(username: str) -> str:
    """Return the login as stored: stripped and in lower case."""
    return username.strip().lower()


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

    async def set_password(self, username: str, password: str) -> None:
        """Change a user's password and end all their sign-ins.

        Raises:
            ValueError: No such user, or the password is too short.
        """
        _check_password(password)
        user = await self._users.get_by_username(normalize_username(username))
        if user is None:
            raise ValueError(f"no user '{username}'")
        user.password_hash = hash_password(password)
        await self._refresh_tokens.revoke_user(user.id, datetime.now(UTC))
        await self._session.commit()

    async def actor(self, user_id: int) -> Actor | None:
        """Return who the user is now, from the database, or None for a missing or disabled user."""
        user = await self._users.get_active(user_id)
        return None if user is None else Actor(id=user.id, role=user.role)

    async def set_role(self, username: str, role: str) -> UserModel:
        """Give a user a role.

        The change is logged by the user's id, never by their names.

        Raises:
            ValueError: No such user, or the role is unknown.
        """
        if role not in ROLES:
            raise ValueError(f"unknown role '{role}' (one of {', '.join(ROLES)})")
        user = await self._users.get_by_username(normalize_username(username))
        if user is None:
            raise ValueError(f"no user '{username}'")
        old: Role = user.role
        user.role = cast(Role, role)
        await self._session.commit()
        logger.info("Role of user %s changed from %s to %s", user.id, old, role)
        return user
