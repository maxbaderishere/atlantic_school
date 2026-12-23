"""the package of the Python course

Revision ID: e5c9f73a0d42
Revises: d4b8e62f9c31
Create Date: 2026-12-23 23:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "e5c9f73a0d42"
down_revision: str | Sequence[str] | None = "d4b8e62f9c31"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

LABEL = "python_course"
LESSONS = 36
PACKAGES = [("group", 180_000, 4), ("individual", 324_000, 8)]
"""``(lesson_kind, price_cents, position)``: a lesson costs as much as in the full course."""

packages = sa.table(
    "lesson_packages",
    sa.column("id", sa.Integer),
    sa.column("lesson_kind", sa.String),
    sa.column("lessons", sa.Integer),
    sa.column("label", sa.String),
    sa.column("price_cents", sa.Integer),
    sa.column("currency", sa.String),
    sa.column("is_active", sa.Boolean),
    sa.column("position", sa.Integer),
)
payments = sa.table("payments", sa.column("package_id", sa.Integer), sa.column("label", sa.String))


def upgrade() -> None:
    """Upgrade schema: the course goes on sale after the full course of the same kind."""
    op.execute(
        packages.update()
        .where(packages.c.lesson_kind == "individual")
        .values(position=packages.c.position + 1)
    )
    op.bulk_insert(
        packages,
        [
            {
                "lesson_kind": lesson_kind,
                "lessons": LESSONS,
                "label": LABEL,
                "price_cents": price_cents,
                "currency": "BRL",
                "is_active": True,
                "position": position,
            }
            for lesson_kind, price_cents, position in PACKAGES
        ],
    )


def downgrade() -> None:
    """Downgrade schema: a package somebody has bought stays, off sale and under a label the old code knows."""
    bought = sa.select(payments.c.package_id)
    op.execute(packages.delete().where(packages.c.label == LABEL, packages.c.id.not_in(bought)))
    op.execute(
        packages.update().where(packages.c.label == LABEL).values(label="full_course", is_active=False)
    )
    op.execute(payments.update().where(payments.c.label == LABEL).values(label="full_course"))
    op.execute(
        packages.update()
        .where(packages.c.lesson_kind == "individual")
        .values(position=packages.c.position - 1)
    )
