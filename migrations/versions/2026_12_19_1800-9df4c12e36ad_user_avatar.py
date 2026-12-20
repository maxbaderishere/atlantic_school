"""Store the selected school icon on the account."""

import sqlalchemy as sa
from alembic import op

revision = "9df4c12e36ad"
down_revision = "e74f1b5c9d36"
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Keep the default picture for all existing accounts."""
    op.add_column("users", sa.Column("avatar", sa.String(16), nullable=True))


def downgrade() -> None:
    """Remove the icon selection."""
    with op.batch_alter_table("users") as batch:
        batch.drop_column("avatar")
