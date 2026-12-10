"""Tables of sign-in: refresh tokens and invite codes."""

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db.base import Base


class RefreshTokenModel(Base):
    """A refresh token, stored as a hash; each refresh replaces it with a new one.

    Attributes:
        id: Primary key.
        user_id: Whose token it is.
        token_hash: SHA-256 of the token; the token itself is only in the browser's cookie.
        family: Id shared by all tokens rotated from one sign-in; a stolen and
            reused token revokes the whole family.
        expires_at: After this the token is refused.
        created_at: When the token was issued.
        revoked_at: When the token was used up or revoked; None while valid.
    """

    __tablename__ = "refresh_tokens"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    family: Mapped[str] = mapped_column(String(32), index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)


class InviteModel(Base):
    """A single-use invite code that lets one person register.

    Attributes:
        id: Primary key.
        code_hash: SHA-256 of the normalized code; the code itself is shown only once.
        created_at: When the code was issued.
        used_at: When the code was redeemed; None while it is free.
        used_by: The user who registered with it; None while free or if that user was deleted.
    """

    __tablename__ = "invites"

    id: Mapped[int] = mapped_column(primary_key=True)
    code_hash: Mapped[str] = mapped_column(String(64), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    used_by: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), default=None)
