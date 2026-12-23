"""Tables of the groups, their members, the lessons and the students who took part in them."""

import uuid
from datetime import datetime
from typing import Literal

from sqlalchemy import DateTime, ForeignKey, Index, String, Text, Uuid, false, func, true
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db.base import Base
from app.core.db.types import UtcDateTime
from app.modules.balance.models import LessonKind

LessonStatus = Literal["planned", "conducted", "cancelled"]
"""``planned`` until a teacher says it was ``conducted`` or ``cancelled``; nothing goes back to planned."""


class GroupModel(Base):
    """A group: one teacher and many students.

    Attributes:
        id: Primary key.
        name: Unique name of the group.
        teacher_id: The group's teacher (a teacher or an admin); a user who still teaches
            a group cannot be deleted.
        created_at: When the group was created.
        kind: Which balance its lessons are charged to; an ``individual`` group has at most one student.
    """

    __tablename__ = "groups"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(64), unique=True)
    teacher_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    kind: Mapped[LessonKind] = mapped_column(String(16), default="group", server_default="group")


class GroupMemberModel(Base):
    """A student in a group; a student may be in many groups.

    Attributes:
        group_id: The group.
        student_id: The student; the index serves "which groups is this student in".
        joined_at: When the student joined.
    """

    __tablename__ = "group_members"

    group_id: Mapped[int] = mapped_column(ForeignKey("groups.id", ondelete="CASCADE"), primary_key=True)
    student_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class LessonModel(Base):
    """A lesson of a group at a time, taught by one teacher (not always the group's).

    Attributes:
        id: Primary key.
        group_id: The group; a group with lessons cannot be deleted.
        teacher_id: Who teaches this lesson: the group's teacher, or a substitute.
        starts_at: Start, UTC.
        ends_at: End, UTC; later than the start.
        series_id: Shared by the lessons made in one go from a repeat rule; null for a single lesson.
        status: ``planned``, ``conducted`` or ``cancelled``.
        feedback: The teacher's text about the lesson; only a conducted lesson has one.
        feedback_shared: Whether the students read the feedback of this lesson and about themselves; false
            for texts written before they could, which the teachers did not write for them.
        participants_fixed: Whether the students of the lesson are the rows of ``lesson_participants``
            (true: it was conducted, cancelled, or ended while the group changed) or the group's
            current members (false: a planned lesson that has not ended, or has ended but the group
            has not changed since). A flag, because an empty group has no rows to tell the two apart.
        kind: The kind the group had when the students were fixed: which balance the lesson is charged to.
            Null while ``participants_fixed`` is false: the lesson follows the group.
        created_at: When the lesson was created.
    """

    __tablename__ = "lessons"
    __table_args__ = (Index("ix_lessons_teacher_id_starts_at", "teacher_id", "starts_at"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    group_id: Mapped[int] = mapped_column(ForeignKey("groups.id", ondelete="RESTRICT"), index=True)
    teacher_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"))
    starts_at: Mapped[datetime] = mapped_column(UtcDateTime())
    ends_at: Mapped[datetime] = mapped_column(UtcDateTime())
    series_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, index=True, default=None)
    status: Mapped[LessonStatus] = mapped_column(String(16), default="planned", server_default="planned")
    feedback: Mapped[str] = mapped_column(Text, default="", server_default="")
    feedback_shared: Mapped[bool] = mapped_column(default=False, server_default=false())
    participants_fixed: Mapped[bool] = mapped_column(default=False, server_default=false())
    kind: Mapped[LessonKind | None] = mapped_column(String(16), default=None)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class LessonParticipantModel(Base):
    """A student of a lesson whose members are fixed: the group's members when it was conducted, cancelled or ended.

    Attributes:
        lesson_id: The lesson.
        student_id: The student.
        feedback: The teacher's text about this student in this lesson.
        attended: Whether the student was there; true until a teacher marks otherwise.
    """

    __tablename__ = "lesson_participants"

    lesson_id: Mapped[int] = mapped_column(ForeignKey("lessons.id", ondelete="CASCADE"), primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    feedback: Mapped[str] = mapped_column(Text, default="", server_default="")
    attended: Mapped[bool] = mapped_column(default=True, server_default=true())
