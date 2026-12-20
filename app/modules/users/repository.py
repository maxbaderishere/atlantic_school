"""Users table."""

from collections.abc import Iterable

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.users.models import UserModel


class UserRepository:
    """Reads and adds users."""

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: The request's database session.
        """
        self._session = session

    async def get(self, user_id: int) -> UserModel | None:
        """Return the user with this id, or None."""
        return await self._session.get(UserModel, user_id)

    async def get_for_update(self, user_id: int) -> UserModel | None:
        """Read the current user row and lock it until the transaction ends."""
        return await self._session.get(UserModel, user_id, populate_existing=True, with_for_update=True)

    async def get_active(self, user_id: int, *, refresh: bool = False) -> UserModel | None:
        """Return the user with this id if they exist and are not disabled, or None.

        Args:
            user_id: The user's id.
            refresh: Read the row again even if the session already holds this user.
        """
        user = await self._session.get(UserModel, user_id, populate_existing=refresh)
        return user if user is not None and user.is_active else None

    async def get_by_username(self, username: str, *, for_update: bool = False) -> UserModel | None:
        """Return the user with this login (already in lower case), or None."""
        query = select(UserModel).where(UserModel.username == username)
        if for_update:
            query = query.with_for_update().execution_options(populate_existing=True)
        result = await self._session.execute(query)
        return result.scalar_one_or_none()

    async def username_taken(self, username: str) -> bool:
        """Whether a user has this login (already in lower case)."""
        result = await self._session.execute(select(UserModel.id).where(UserModel.username == username))
        return result.first() is not None

    async def nick_taken(self, mc_nick: str) -> bool:
        """Whether a user has this Minecraft nick, in any letter case: the game ignores it."""
        result = await self._session.execute(
            select(UserModel.id).where(func.lower(UserModel.mc_nick) == mc_nick.lower()),
        )
        return result.first() is not None

    async def get_by_nick(self, nick: str) -> UserModel | None:
        """Return the user with this Minecraft nick, in any letter case, or None."""
        result = await self._session.execute(
            select(UserModel).where(func.lower(UserModel.mc_nick) == nick.lower())
        )
        return result.scalar_one_or_none()

    async def active_nicks(self) -> list[str]:
        """Return the Minecraft nicks of all active users, sorted ignoring letter case.

        The sort runs in Python so the order does not depend on the database collation.
        """
        result = await self._session.execute(select(UserModel.mc_nick).where(UserModel.is_active.is_(True)))
        return sorted(result.scalars().all(), key=str.lower)

    async def refresh(self, user: UserModel) -> None:
        """Read the user's row again: what other requests committed since it was loaded replaces what the session holds."""
        await self._session.refresh(user)

    async def get_many(self, user_ids: Iterable[int]) -> list[UserModel]:
        """Return the users with these ids (those that exist), in no particular order.

        The rows are always read afresh: a user the session loaded earlier gets the role and
        activity other requests have committed since, so checks made after the schedule lock see them.
        """
        ids = set(user_ids)
        if not ids:
            return []
        result = await self._session.execute(
            select(UserModel).where(UserModel.id.in_(ids)).execution_options(populate_existing=True),
        )
        return list(result.scalars().all())

    async def list_all(self, role: str | None = None) -> list[UserModel]:
        """Return all users, or those with this role, in no particular order."""
        query = select(UserModel)
        if role is not None:
            query = query.where(UserModel.role == role)
        return list((await self._session.execute(query)).scalars().all())

    async def add(self, username: str, password_hash: str, mc_nick: str) -> UserModel:
        """Add a user; it gets its id when the session flushes.

        Returns:
            The new user.
        """
        user = UserModel(username=username, password_hash=password_hash, mc_nick=mc_nick)
        self._session.add(user)
        await self._session.flush()
        return user
