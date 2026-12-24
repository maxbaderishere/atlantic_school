"""the profile of a user: date of birth, gender, email

Revision ID: a7eb195c2f64
Revises: f6da084b1e53
Create Date: 2026-12-24 15:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "a7eb195c2f64"
down_revision: str | Sequence[str] | None = "f6da084b1e53"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema: nobody has told anything yet."""
    op.add_column("users", sa.Column("birth_date", sa.Date(), nullable=True))
    op.add_column("users", sa.Column("gender", sa.String(length=8), nullable=True))
    op.add_column("users", sa.Column("email", sa.String(length=254), nullable=True))


def downgrade() -> None:
    """Downgrade schema: what the families told is dropped."""
    with op.batch_alter_table("users") as batch:
        batch.drop_column("email")
        batch.drop_column("gender")
        batch.drop_column("birth_date")
