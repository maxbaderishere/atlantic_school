"""Invite codes: making, normalizing and hashing."""

import hashlib
import secrets

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.invite_repository import InviteRepository

INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
INVITE_LENGTH = 8
MAX_INVITES_PER_CALL = 100


def normalize_invite(code: str) -> str:
    """Return the code without spaces and dashes, in upper case."""
    return code.replace(" ", "").replace("-", "").upper()


def hash_invite(code: str) -> str:
    """Return the SHA-256 of the normalized code, as stored in the database."""
    return hashlib.sha256(normalize_invite(code).encode()).hexdigest()


def new_invite_code() -> str:
    """Return a random code in the printed form ``XXXX-XXXX``."""
    chars = "".join(secrets.choice(INVITE_ALPHABET) for _ in range(INVITE_LENGTH))
    half = INVITE_LENGTH // 2
    return f"{chars[:half]}-{chars[half:]}"


class InviteService:
    """Issues invite codes."""

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: The database session to store the codes in.
        """
        self._session = session
        self._invites = InviteRepository(session)

    async def create(self, count: int) -> list[str]:
        """Create and store invite codes.

        Args:
            count: How many codes, from 1 to 100.

        Returns:
            The codes in the printed form; only their hashes are stored.

        Raises:
            ValueError: If count is out of range.
        """
        if not 1 <= count <= MAX_INVITES_PER_CALL:
            raise ValueError(f"count must be from 1 to {MAX_INVITES_PER_CALL}")
        codes = [new_invite_code() for _ in range(count)]
        for code in codes:
            await self._invites.add(hash_invite(code))
        await self._session.commit()
        return codes
