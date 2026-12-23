"""feedback of a lesson that its students may read

Revision ID: b29e5a9c1f73
Revises: a18c4d7f2b60
Create Date: 2026-12-23 15:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "b29e5a9c1f73"
down_revision: str | Sequence[str] | None = "a18c4d7f2b60"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema: the feedback already written stays hidden from students."""
    with op.batch_alter_table("lessons", schema=None) as batch_op:
        batch_op.add_column(
            sa.Column("feedback_shared", sa.Boolean(), server_default=sa.false(), nullable=False)
        )


def downgrade() -> None:
    """Downgrade schema: which feedback was open to students is forgotten."""
    with op.batch_alter_table("lessons", schema=None) as batch_op:
        batch_op.drop_column("feedback_shared")
