"""the ledger of lessons, the kind of a group and attendance

Revision ID: a18c4d7f2b60
Revises: 9df4c12e36ad
Create Date: 2026-12-23 12:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "a18c4d7f2b60"
down_revision: str | Sequence[str] | None = "9df4c12e36ad"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema: existing groups are of the kind ``group``, everyone on old lessons attended."""
    op.create_table(
        "lesson_ledger",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("student_id", sa.Integer(), nullable=False),
        sa.Column("lesson_kind", sa.String(length=16), nullable=False),
        sa.Column("amount", sa.Integer(), nullable=False),
        sa.Column("kind", sa.String(length=16), nullable=False),
        sa.Column("lesson_id", sa.Integer(), nullable=True),
        sa.Column("lesson_starts_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("round", sa.Integer(), server_default="1", nullable=False),
        sa.Column("payment_id", sa.Integer(), nullable=True),
        sa.Column("comment", sa.String(length=200), server_default="", nullable=False),
        sa.Column("actor_id", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("amount <> 0", name=op.f("ck_lesson_ledger_amount_not_zero")),
        sa.ForeignKeyConstraint(["student_id"], ["users.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["lesson_id"], ["lessons.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["actor_id"], ["users.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "lesson_id", "student_id", "kind", "round", name=op.f("uq_lesson_ledger_lesson_id")
        ),
        sa.UniqueConstraint("payment_id", "kind", name=op.f("uq_lesson_ledger_payment_id")),
    )
    with op.batch_alter_table("lesson_ledger", schema=None) as batch_op:
        batch_op.create_index(
            "ix_lesson_ledger_student_id_created_at", ["student_id", "created_at"], unique=False
        )

    with op.batch_alter_table("groups", schema=None) as batch_op:
        batch_op.add_column(sa.Column("kind", sa.String(length=16), server_default="group", nullable=False))
    with op.batch_alter_table("lesson_participants", schema=None) as batch_op:
        batch_op.add_column(sa.Column("attended", sa.Boolean(), server_default=sa.true(), nullable=False))


def downgrade() -> None:
    """Downgrade schema: the ledger is dropped with all balances."""
    with op.batch_alter_table("lesson_participants", schema=None) as batch_op:
        batch_op.drop_column("attended")
    with op.batch_alter_table("groups", schema=None) as batch_op:
        batch_op.drop_column("kind")

    with op.batch_alter_table("lesson_ledger", schema=None) as batch_op:
        batch_op.drop_index("ix_lesson_ledger_student_id_created_at")
    op.drop_table("lesson_ledger")
