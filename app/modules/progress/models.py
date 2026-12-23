"""The table of the progress of lessons."""

from datetime import datetime

from sqlalchemy import JSON, ForeignKey, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db.base import Base
from app.core.db.types import UtcDateTime

_Json = JSON().with_variant(JSONB(), "postgresql")


class LessonProgressModel(Base):
    """What one user has done in one lesson.

    Attributes:
        user_id: Whose progress.
        lesson_id: The id the lesson has in the page; the lesson may no longer exist.
        done: Ids of the steps done, in the order they arrived.
        hints: Step id -> how many of its hints were opened.
        project_id: The project the lesson is written in; not checked, it may be deleted.
        updated_at: When the row last changed.
    """

    __tablename__ = "lesson_progress"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    lesson_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    done: Mapped[list[str]] = mapped_column(_Json)
    hints: Mapped[dict[str, int]] = mapped_column(_Json)
    project_id: Mapped[int | None]
    updated_at: Mapped[datetime] = mapped_column(UtcDateTime())
