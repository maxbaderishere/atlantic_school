"""packages of lessons, payments and the key of a hand entry

Revision ID: d4b8e62f9c31
Revises: c3a7d51e8b20
Create Date: 2026-12-23 21:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "d4b8e62f9c31"
down_revision: str | Sequence[str] | None = "c3a7d51e8b20"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

PACKAGES = [
    ("group", 1, "lessons", 6_000),
    ("group", 10, "lessons", 55_000),
    ("group", 24, "full_course", 120_000),
    ("individual", 1, "lessons", 11_000),
    ("individual", 10, "lessons", 100_000),
    ("individual", 24, "full_course", 216_000),
]
"""``(lesson_kind, lessons, label, price_cents)`` of the first packages, in their order."""


def upgrade() -> None:
    """Upgrade schema: six packages are on sale once a provider is set up."""
    packages = op.create_table(
        "lesson_packages",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("lesson_kind", sa.String(length=16), nullable=False),
        sa.Column("lessons", sa.Integer(), nullable=False),
        sa.Column("label", sa.String(length=16), nullable=False),
        sa.Column("price_cents", sa.Integer(), nullable=False),
        sa.Column("currency", sa.String(length=3), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.CheckConstraint("lessons > 0", name=op.f("ck_lesson_packages_lessons_positive")),
        sa.CheckConstraint("price_cents > 0", name=op.f("ck_lesson_packages_price_positive")),
        sa.PrimaryKeyConstraint("id"),
    )
    op.bulk_insert(
        packages,
        [
            {
                "lesson_kind": lesson_kind,
                "lessons": lessons,
                "label": label,
                "price_cents": price_cents,
                "currency": "BRL",
                "is_active": True,
                "position": position,
            }
            for position, (lesson_kind, lessons, label, price_cents) in enumerate(PACKAGES, start=1)
        ],
    )
    op.create_table(
        "payments",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("public_id", sa.Uuid(), nullable=False),
        sa.Column("student_id", sa.Integer(), nullable=False),
        sa.Column("package_id", sa.Integer(), nullable=False),
        sa.Column("lesson_kind", sa.String(length=16), nullable=False),
        sa.Column("lessons", sa.Integer(), nullable=False),
        sa.Column("label", sa.String(length=16), nullable=False),
        sa.Column("amount_cents", sa.Integer(), nullable=False),
        sa.Column("currency", sa.String(length=3), nullable=False),
        sa.Column("method", sa.String(length=16), nullable=False),
        sa.Column("provider", sa.String(length=32), nullable=False),
        sa.Column("external_id", sa.String(length=128), nullable=True),
        sa.Column("idempotency_key", sa.String(length=64), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False),
        sa.Column("checkout", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("paid_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["student_id"], ["users.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["package_id"], ["lesson_packages.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("public_id", name=op.f("uq_payments_public_id")),
        sa.UniqueConstraint("provider", "external_id", name=op.f("uq_payments_provider")),
        sa.UniqueConstraint("student_id", "idempotency_key", name=op.f("uq_payments_student_id")),
    )
    with op.batch_alter_table("lesson_ledger", schema=None) as batch_op:
        batch_op.add_column(sa.Column("idempotency_key", sa.String(length=64), nullable=True))
        batch_op.create_unique_constraint(
            batch_op.f("uq_lesson_ledger_actor_id"), ["actor_id", "idempotency_key"]
        )
        batch_op.create_foreign_key(
            batch_op.f("fk_lesson_ledger_payment_id_payments"),
            "payments",
            ["payment_id"],
            ["id"],
            ondelete="RESTRICT",
        )


def downgrade() -> None:
    """Downgrade schema: payments and packages are dropped. The rows of the ledger about them stay, so do
    the balances, but no longer say which payment they were for."""
    with op.batch_alter_table("lesson_ledger", schema=None) as batch_op:
        batch_op.drop_constraint(batch_op.f("fk_lesson_ledger_payment_id_payments"), type_="foreignkey")
        batch_op.drop_constraint(batch_op.f("uq_lesson_ledger_actor_id"), type_="unique")
        batch_op.drop_column("idempotency_key")
    ledger = sa.table("lesson_ledger", sa.column("payment_id", sa.Integer))
    op.execute(ledger.update().values(payment_id=None).where(ledger.c.payment_id.is_not(None)))
    op.drop_table("payments")
    op.drop_table("lesson_packages")
