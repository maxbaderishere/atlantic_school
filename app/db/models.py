"""Tables of the school database."""

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class UserModel(Base):
    """A person who signs in to the IDE.

    Attributes:
        id: Primary key; the ``sub`` of the user's access tokens.
        username: Login, stored in lower case.
        password_hash: Argon2 hash of the password.
        mc_nick: Minecraft nick; player commands act on this player.
        is_active: A disabled user cannot sign in or refresh tokens.
        created_at: When the user was created.
    """

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(32), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    mc_nick: Mapped[str] = mapped_column(String(16), unique=True)
    is_active: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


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
