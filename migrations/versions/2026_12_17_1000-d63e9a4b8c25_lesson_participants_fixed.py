"""the members of old lessons are fixed

Revision ID: d63e9a4b8c25
Revises: c52d8f3a7b14
Create Date: 2026-12-17 10:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "d63e9a4b8c25"
down_revision: str | Sequence[str] | None = "c52d8f3a7b14"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

lessons = sa.table(
    "lessons",
    sa.column("id", sa.Integer),
    sa.column("group_id", sa.Integer),
    sa.column("status", sa.String),
    sa.column("ends_at", sa.DateTime(timezone=True)),
    sa.column("participants_fixed", sa.Boolean),
)
group_members = sa.table(
    "group_members", sa.column("group_id", sa.Integer), sa.column("student_id", sa.Integer)
)
participants = sa.table(
    "lesson_participants",
    sa.column("lesson_id", sa.Integer),
    sa.column("student_id", sa.Integer),
    sa.column("feedback", sa.Text),
)


def upgrade() -> None:
    """Upgrade schema: conducted lessons already have their participants; cancelled lessons and
    planned ones that ended get the group's members of today, as the best record there is."""
    with op.batch_alter_table("lessons", schema=None) as batch_op:
        batch_op.add_column(
            sa.Column("participants_fixed", sa.Boolean(), server_default=sa.false(), nullable=False)
        )

    old = sa.or_(
        lessons.c.status == "cancelled",
        sa.and_(lessons.c.status == "planned", lessons.c.ends_at <= sa.func.current_timestamp()),
    )
    op.execute(
        participants.insert().from_select(
            ["lesson_id", "student_id", "feedback"],
            sa.select(lessons.c.id, group_members.c.student_id, sa.literal(""))
            .select_from(lessons.join(group_members, group_members.c.group_id == lessons.c.group_id))
            .where(old),
        ),
    )
    op.execute(
        lessons.update().where(sa.or_(old, lessons.c.status == "conducted")).values(participants_fixed=True)
    )


def downgrade() -> None:
    """Downgrade schema: the rows of lessons that are not conducted are dropped with the flag."""
    op.execute(
        participants.delete().where(
            participants.c.lesson_id.in_(sa.select(lessons.c.id).where(lessons.c.status != "conducted")),
        ),
    )
    with op.batch_alter_table("lessons", schema=None) as batch_op:
        batch_op.drop_column("participants_fixed")
