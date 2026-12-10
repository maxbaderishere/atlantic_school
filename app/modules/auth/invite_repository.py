"""Invites table."""

from datetime import datetime

from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.models import InviteModel


class InviteRepository:
    """Stores invite codes by hash and redeems them."""

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: The request's database session.
        """
        self._session = session

    async def add(self, code_hash: str) -> None:
        """Store a new free invite."""
        self._session.add(InviteModel(code_hash=code_hash))
        await self._session.flush()

    async def claim(self, code_hash: str, now: datetime) -> int | None:
        """Mark a free invite as used and return its id, or None if there is none.

        One conditional ``UPDATE`` makes the redemption atomic: in Postgres a
        second identical statement waits for the row lock and, after the first
        transaction commits, no longer finds ``used_at IS NULL``. So one code
        can never register two people.
        """
        result = await self._session.execute(
            update(InviteModel)
            .where(InviteModel.code_hash == code_hash, InviteModel.used_at.is_(None))
            .values(used_at=now)
            .returning(InviteModel.id),
        )
        return result.scalar_one_or_none()

    async def set_used_by(self, invite_id: int, user_id: int) -> None:
        """Record who registered with the invite."""
        await self._session.execute(
            update(InviteModel).where(InviteModel.id == invite_id).values(used_by=user_id),
        )
