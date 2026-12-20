"""lessons and their participants

Revision ID: c52d8f3a7b14
Revises: b41c7e29d6f0
Create Date: 2026-12-16 14:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "c52d8f3a7b14"
down_revision: str | Sequence[str] | None = "b41c7e29d6f0"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "lessons",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("group_id", sa.Integer(), nullable=False),
        sa.Column("teacher_id", sa.Integer(), nullable=False),
        sa.Column("starts_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ends_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("series_id", sa.Uuid(), nullable=True),
        sa.Column("status", sa.String(length=16), server_default="planned", nullable=False),
        sa.Column("feedback", sa.Text(), server_default="", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["group_id"], ["groups.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["teacher_id"], ["users.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
    )
    with op.batch_alter_table("lessons", schema=None) as batch_op:
        batch_op.create_index(batch_op.f("ix_lessons_group_id"), ["group_id"], unique=False)
        batch_op.create_index(batch_op.f("ix_lessons_series_id"), ["series_id"], unique=False)
        batch_op.create_index("ix_lessons_teacher_id_starts_at", ["teacher_id", "starts_at"], unique=False)

    op.create_table(
        "lesson_participants",
        sa.Column("lesson_id", sa.Integer(), nullable=False),
        sa.Column("student_id", sa.Integer(), nullable=False),
        sa.Column("feedback", sa.Text(), server_default="", nullable=False),
        sa.ForeignKeyConstraint(["lesson_id"], ["lessons.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["student_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("lesson_id", "student_id"),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table("lesson_participants")
    with op.batch_alter_table("lessons", schema=None) as batch_op:
        batch_op.drop_index("ix_lessons_teacher_id_starts_at")
        batch_op.drop_index(batch_op.f("ix_lessons_series_id"))
        batch_op.drop_index(batch_op.f("ix_lessons_group_id"))

    op.drop_table("lessons")
