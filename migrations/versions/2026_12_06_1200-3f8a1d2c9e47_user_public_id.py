"""user public id

Revision ID: 3f8a1d2c9e47
Revises: 6cd648f96eec
Create Date: 2026-12-06 12:00:00.000000

"""

import uuid
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "3f8a1d2c9e47"
down_revision: str | Sequence[str] | None = "6cd648f96eec"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema: every user, the existing ones too, gets a random public id."""
    with op.batch_alter_table("users", schema=None) as batch_op:
        batch_op.add_column(sa.Column("public_id", sa.Uuid(), nullable=True))

    users = sa.table("users", sa.column("id", sa.Integer()), sa.column("public_id", sa.Uuid()))
    connection = op.get_bind()
    for user_id in connection.execute(sa.select(users.c.id)).scalars().all():
        connection.execute(users.update().where(users.c.id == user_id).values(public_id=uuid.uuid4()))

    with op.batch_alter_table("users", schema=None) as batch_op:
        batch_op.alter_column("public_id", existing_type=sa.Uuid(), nullable=False)
        batch_op.create_unique_constraint(batch_op.f("uq_users_public_id"), ["public_id"])


def downgrade() -> None:
    """Downgrade schema."""
    with op.batch_alter_table("users", schema=None) as batch_op:
        batch_op.drop_constraint(batch_op.f("uq_users_public_id"), type_="unique")
        batch_op.drop_column("public_id")
