"""Table of the users."""

import uuid
from datetime import datetime
from typing import Literal

from sqlalchemy import DateTime, String, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db.base import Base
from app.modules.users.roles import Role

Avatar = Literal[
    "student", "freckles", "headphones", "ribbons", "fox", "panda", "axolotl", "robot", "dragon", "bee"
]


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
        role: ``student`` (default), ``teacher`` or ``admin``; read from the database on every
            panel request, never from the token.
        name: The person's real name, set only by an admin; the UI shows the nick while it is null.
        avatar: School icon identifier, null until the first choice.
        is_active: A disabled user cannot sign in or refresh tokens.
        created_at: When the user was created.
    """

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    public_id: Mapped[uuid.UUID] = mapped_column(Uuid, unique=True, default=uuid.uuid4)
    username: Mapped[str] = mapped_column(String(32), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    mc_nick: Mapped[str] = mapped_column(String(16), unique=True)
    role: Mapped[Role] = mapped_column(String(16), server_default="student", default="student")
    name: Mapped[str | None] = mapped_column(String(64), default=None)
    avatar: Mapped[Avatar | None] = mapped_column(String(16))
    is_active: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
