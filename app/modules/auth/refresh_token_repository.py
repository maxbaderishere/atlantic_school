"""Refresh tokens table."""

from datetime import datetime

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.models import RefreshTokenModel


class RefreshTokenRepository:
    """Stores refresh tokens by hash and revokes them."""

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: The request's database session.
        """
        self._session = session

    async def add(self, user_id: int, token_hash: str, family: str, expires_at: datetime) -> None:
        """Store a new token."""
        self._session.add(
            RefreshTokenModel(
                user_id=user_id,
                token_hash=token_hash,
                family=family,
                expires_at=expires_at,
            )
        )
        await self._session.flush()

    async def owner_id(self, token_hash: str) -> int | None:
        """Find the user to lock before taking a refresh-token lock."""
        result = await self._session.execute(
            select(RefreshTokenModel.user_id).where(RefreshTokenModel.token_hash == token_hash),
        )
        return result.scalar_one_or_none()

    async def get_for_update(self, token_hash: str) -> RefreshTokenModel | None:
        """Return the token with this hash and lock its row until commit, or None.

        The lock makes two refreshes with the same token run one after the other.
        """
        result = await self._session.execute(
            select(RefreshTokenModel).where(RefreshTokenModel.token_hash == token_hash).with_for_update(),
        )
        return result.scalar_one_or_none()

    async def revoke_family(self, family: str, now: datetime) -> None:
        """Revoke every still valid token of a sign-in."""
        await self._session.execute(
            update(RefreshTokenModel)
            .where(RefreshTokenModel.family == family, RefreshTokenModel.revoked_at.is_(None))
            .values(revoked_at=now),
        )

    async def revoke_user(self, user_id: int, now: datetime) -> None:
        """Revoke every still valid token of a user, on all devices."""
        await self._session.execute(
            update(RefreshTokenModel)
            .where(RefreshTokenModel.user_id == user_id, RefreshTokenModel.revoked_at.is_(None))
            .values(revoked_at=now),
        )
