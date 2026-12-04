"""Users table."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import UserModel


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

    async def get_by_username(self, username: str) -> UserModel | None:
        """Return the user with this login (already in lower case), or None."""
        result = await self._session.execute(select(UserModel).where(UserModel.username == username))
        return result.scalar_one_or_none()

    async def exists(self, username: str, mc_nick: str) -> bool:
        """Whether the login or the Minecraft nick is already taken."""
        result = await self._session.execute(
            select(UserModel.id).where((UserModel.username == username) | (UserModel.mc_nick == mc_nick)),
        )
        return result.first() is not None

    async def add(self, username: str, password_hash: str, mc_nick: str) -> UserModel:
        """Add a user; it gets its id when the session flushes.

        Returns:
            The new user.
        """
        user = UserModel(username=username, password_hash=password_hash, mc_nick=mc_nick)
        self._session.add(user)
        await self._session.flush()
        return user
