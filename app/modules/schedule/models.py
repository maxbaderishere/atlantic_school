"""Tables of the groups and their members."""

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db.base import Base


class GroupModel(Base):
    """A group: one teacher and many students.

    Attributes:
        id: Primary key.
        name: Unique name of the group.
        teacher_id: The group's teacher (a teacher or an admin); a user who still teaches
            a group cannot be deleted.
        created_at: When the group was created.
    """

    __tablename__ = "groups"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(64), unique=True)
    teacher_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class GroupMemberModel(Base):
    """A student in a group; a student may be in many groups.

    Attributes:
        group_id: The group.
        student_id: The student; the index serves "which groups is this student in".
        joined_at: When the student joined.
    """

    __tablename__ = "group_members"

    group_id: Mapped[int] = mapped_column(ForeignKey("groups.id", ondelete="CASCADE"), primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, index=True)
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
