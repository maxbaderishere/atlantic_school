"""The table of the ledger of lessons."""

from datetime import datetime
from typing import Literal

from sqlalchemy import CheckConstraint, ForeignKey, Index, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db.base import Base
from app.core.db.types import UtcDateTime

LessonKind = Literal["group", "individual"]
"""The two balances of a student; a lesson of one never pays for a lesson of the other."""

LedgerKind = Literal["purchase", "manual", "lesson", "lesson_return", "refund"]
"""Why a row exists: paid on the site, set by an admin, charged for a lesson, given back for a lesson,
or the money was refunded."""


class LessonLedgerModel(Base):
    """One change of a student's balance; the balance is the sum of the rows of one lesson kind.

    Rows are only added, never changed or deleted: a mistake is corrected by a new row.

    Attributes:
        id: Primary key; a newer row has a bigger one.
        student_id: Whose balance; a student with rows cannot be deleted.
        lesson_kind: Which of the two balances.
        amount: Lessons added (positive) or taken (negative); never zero.
        kind: Why the row exists.
        lesson_id: The lesson charged or given back; null for other rows and once the lesson is deleted.
        lesson_starts_at: When that lesson started; stays when the lesson is deleted.
        round: Which charge of the lesson this is: 1, and one more after each return and new charge.
        payment_id: The payment that was credited or refunded; null for other rows.
        idempotency_key: The key a hand entry came with: the same key again is the same entry.
        comment: Why, in words; empty when there is nothing to say.
        actor_id: Who made the row; null when nobody did (a payment).
        created_at: When the row was added.
    """

    __tablename__ = "lesson_ledger"
    __table_args__ = (
        CheckConstraint("amount <> 0", name="amount_not_zero"),
        # A lesson is charged, and a payment credited, once even when the requests come at the same time
        UniqueConstraint("lesson_id", "student_id", "kind", "round"),
        UniqueConstraint("payment_id", "kind"),
        UniqueConstraint("actor_id", "idempotency_key"),
        Index("ix_lesson_ledger_student_id_created_at", "student_id", "created_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"))
    lesson_kind: Mapped[LessonKind] = mapped_column(String(16))
    amount: Mapped[int]
    kind: Mapped[LedgerKind] = mapped_column(String(16))
    lesson_id: Mapped[int | None] = mapped_column(ForeignKey("lessons.id", ondelete="SET NULL"), default=None)
    lesson_starts_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), default=None)
    round: Mapped[int] = mapped_column(default=1, server_default="1")
    payment_id: Mapped[int | None] = mapped_column(
        ForeignKey("payments.id", ondelete="RESTRICT"), default=None
    )
    idempotency_key: Mapped[str | None] = mapped_column(String(64), default=None)
    comment: Mapped[str] = mapped_column(String(200), default="", server_default="")
    actor_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), default=None)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), server_default=func.now())
