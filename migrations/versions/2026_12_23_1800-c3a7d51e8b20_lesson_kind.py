"""a lesson keeps the kind its group had when it took place

Revision ID: c3a7d51e8b20
Revises: b29e5a9c1f73
Create Date: 2026-12-23 18:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "c3a7d51e8b20"
down_revision: str | Sequence[str] | None = "b29e5a9c1f73"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

groups = sa.table("groups", sa.column("id", sa.Integer), sa.column("kind", sa.String))
lessons = sa.table(
    "lessons",
    sa.column("group_id", sa.Integer),
    sa.column("participants_fixed", sa.Boolean),
    sa.column("kind", sa.String),
)


def upgrade() -> None:
    """Upgrade schema: lessons whose students are fixed get the kind of the group of today, as the best
    record there is; the others follow the group."""
    with op.batch_alter_table("lessons", schema=None) as batch_op:
        batch_op.add_column(sa.Column("kind", sa.String(length=16), nullable=True))
    kind = sa.select(groups.c.kind).where(groups.c.id == lessons.c.group_id).scalar_subquery()
    op.execute(lessons.update().where(lessons.c.participants_fixed.is_(sa.true())).values(kind=kind))


def downgrade() -> None:
    """Downgrade schema: a past lesson is of the kind of its group again."""
    with op.batch_alter_table("lessons", schema=None) as batch_op:
        batch_op.drop_column("kind")
