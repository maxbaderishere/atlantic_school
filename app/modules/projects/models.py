"""Table of the saved projects."""

from datetime import datetime
from types import MappingProxyType
from typing import Any

from sqlalchemy import JSON, DateTime, ForeignKey, String, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db.base import Base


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

    __mapper_args__ = MappingProxyType({"version_id_col": revision})
