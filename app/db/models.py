"""Tables of the school database."""

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import JSON, DateTime, ForeignKey, String, UniqueConstraint, Uuid, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class UserModel(Base):
    """A person who signs in to the IDE.

    Attributes:
        id: Primary key; the ``sub`` of the user's access tokens.
        public_id: Random id the Minecraft side knows the user by: the plugin's
            queues and the owners of the user's entities. Unlike ``id`` it does
            not reveal the order of sign-ups, and it never changes.
        username: Login, stored in lower case.
        password_hash: Argon2 hash of the password.
        mc_nick: Minecraft nick; player commands act on this player.
        is_active: A disabled user cannot sign in or refresh tokens.
        created_at: When the user was created.
    """

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    public_id: Mapped[uuid.UUID] = mapped_column(Uuid, unique=True, default=uuid.uuid4)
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


class ProjectModel(Base):
    """A saved program of a user: Python files or McConstructor blocks.

    Attributes:
        id: Primary key.
        user_id: Whose project it is.
        language: ``python`` or ``mcconstructor``; equal to ``data["format"]``.
        name: Name the student gave it; unique per user and language.
        data: The program in a versioned envelope ``{"format", "version", ...}``:
            ``files`` (name -> text) for Python, ``workspace`` (Blockly's JSON
            serialization) for McConstructor. The API checks only the envelope;
            the page reads and upgrades the rest.
        created_at: When the project was created.
        updated_at: When its name or data last changed.
        revision: 1 for a new project, one more after each change. A change based on
            an older revision is refused, so two open tabs do not overwrite each other;
            SQLAlchemy also checks it in the ``UPDATE`` (``version_id_col``).
    """

    __tablename__ = "projects"
    __table_args__ = (UniqueConstraint("user_id", "language", "name"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    language: Mapped[str] = mapped_column(String(16))
    name: Mapped[str] = mapped_column(String(64))
    data: Mapped[dict[str, Any]] = mapped_column(JSON().with_variant(JSONB(), "postgresql"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    revision: Mapped[int] = mapped_column(server_default="1")

    __mapper_args__ = {"version_id_col": revision}


class PlotModel(Base):
    """A plot: the square of the plots world that belongs to one user.

    World coordinates are not stored: Core computes them from the cell.

    Attributes:
        id: Primary key.
        user_id: Whose plot it is; a user has at most one.
        world: Name of the world the plot is in.
        gx: Cell column in the plot grid.
        gz: Cell row in the plot grid.
        created_at: When the plot was assigned.
    """

    __tablename__ = "plots"
    __table_args__ = (UniqueConstraint("world", "gx", "gz"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    world: Mapped[str] = mapped_column(String(32))
    gx: Mapped[int]
    gz: Mapped[int]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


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
