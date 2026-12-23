"""Table of the projects sent to the gallery."""

from datetime import datetime
from types import MappingProxyType
from typing import Any, Literal

from sqlalchemy import JSON, ForeignKey, LargeBinary, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db.base import Base
from app.core.db.types import UtcDateTime

GalleryStatus = Literal["pending", "approved", "rejected"]
"""``pending`` waits for the check, ``approved`` is in the gallery, ``rejected`` is seen only by its author."""


class GalleryEntryModel(Base):
    """A project as its author sent it to the gallery; a project has at most one entry.

    ``data`` is a copy made when the project was sent: what the admin approved is what everyone
    sees, whatever the student changes in the project later.

    Attributes:
        id: Primary key.
        project_id: The project it was made from; deleting the project removes the entry.
        author_id: Who sent it.
        language: Language of the project.
        title: Title in the gallery; the project's own name may differ.
        description: What the author wrote about it; may be empty.
        data: Copy of the project's data. Loaded only when asked for: it may be large.
        photo: The picture, or None. Loaded only when asked for.
        photo_type: Media type of the picture; None when there is no picture.
        status: Where the entry is in the check.
        note: What the admin told the author about a rejection.
        submitted_at: When it was last sent.
        reviewed_at: When an admin last decided; None while it waits.
        reviewed_by: The admin who decided.
        revision: One more after each change. The admin decides about the revision they have seen,
            so a version sent in between is never approved unseen (``version_id_col``).
    """

    __tablename__ = "gallery_entries"

    id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), unique=True)
    author_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    language: Mapped[str] = mapped_column(String(16))
    title: Mapped[str] = mapped_column(String(64))
    description: Mapped[str] = mapped_column(Text)
    data: Mapped[dict[str, Any]] = mapped_column(JSON().with_variant(JSONB(), "postgresql"), deferred=True)
    photo: Mapped[bytes | None] = mapped_column(LargeBinary, default=None, deferred=True)
    photo_type: Mapped[str | None] = mapped_column(String(16), default=None)
    status: Mapped[GalleryStatus] = mapped_column(String(16), index=True)
    note: Mapped[str | None] = mapped_column(String(500), default=None)
    submitted_at: Mapped[datetime] = mapped_column(UtcDateTime)
    reviewed_at: Mapped[datetime | None] = mapped_column(UtcDateTime, default=None)
    reviewed_by: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), default=None)
    revision: Mapped[int] = mapped_column(server_default="1")

    __mapper_args__ = MappingProxyType({"version_id_col": revision})
