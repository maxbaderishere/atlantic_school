"""The tables of the packages on sale and of the payments."""

import uuid
from datetime import UTC, datetime
from typing import Any, Literal

from sqlalchemy import JSON, CheckConstraint, ForeignKey, String, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db.base import Base
from app.core.db.types import UtcDateTime
from app.modules.balance.models import LessonKind
from app.modules.payments.providers.base import Currency, PaymentMethod, PaymentStatus

PackageLabel = Literal["lessons", "full_course", "python_course"]
"""How the page names a package: by its number of lessons, as the full course or as the Python course."""


class LessonPackageModel(Base):
    """A number of lessons sold together.

    The first packages come from a migration; an admin changes the price and takes a package off
    sale, nothing else.

    Attributes:
        id: Primary key.
        lesson_kind: Which balance the lessons go to.
        lessons: How many lessons.
        label: How the page names it.
        price_cents: The price of the whole package.
        currency: ISO 4217 code of the price.
        is_active: On sale.
        position: Its place in the list.
    """

    __tablename__ = "lesson_packages"
    __table_args__ = (
        CheckConstraint("lessons > 0", name="lessons_positive"),
        CheckConstraint("price_cents > 0", name="price_positive"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    lesson_kind: Mapped[LessonKind] = mapped_column(String(16))
    lessons: Mapped[int]
    label: Mapped[PackageLabel] = mapped_column(String(16))
    price_cents: Mapped[int]
    currency: Mapped[Currency] = mapped_column(String(3))
    is_active: Mapped[bool] = mapped_column(default=True)
    position: Mapped[int]


class PaymentModel(Base):
    """One attempt to buy a package.

    What was bought and for how much is copied here: the package may change later. The payer's
    address is not here on purpose.

    Attributes:
        id: Primary key; a newer payment has a bigger one.
        public_id: What the page, the address and the provider know it by.
        student_id: Whose balance the lessons go to.
        package_id: The package that was chosen.
        lesson_kind: Which balance, as it was in the package.
        lessons: How many lessons, as it was in the package.
        label: The name of the package at that moment.
        amount_cents: The price at that moment.
        currency: ISO 4217 code of the price.
        method: How the payer chose to pay.
        provider: Name of the provider that takes the money.
        external_id: The payment's id at the provider; null until the provider has answered.
        idempotency_key: The page's key: the same key again is the same payment.
        status: Where the payment is; changed only by ``PaymentService``.
        checkout: How to pay it, as the page gets it; only while the status is ``pending``.
        created_at: When it was started.
        paid_at: When the school learnt that it was paid; stays after a refund.
    """

    __tablename__ = "payments"
    __table_args__ = (
        UniqueConstraint("provider", "external_id"),
        UniqueConstraint("student_id", "idempotency_key"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    public_id: Mapped[uuid.UUID] = mapped_column(Uuid, unique=True, default=uuid.uuid4)
    student_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"))
    package_id: Mapped[int] = mapped_column(ForeignKey("lesson_packages.id", ondelete="RESTRICT"))
    lesson_kind: Mapped[LessonKind] = mapped_column(String(16))
    lessons: Mapped[int]
    label: Mapped[PackageLabel] = mapped_column(String(16))
    amount_cents: Mapped[int]
    currency: Mapped[Currency] = mapped_column(String(3))
    method: Mapped[PaymentMethod] = mapped_column(String(16))
    provider: Mapped[str] = mapped_column(String(32))
    external_id: Mapped[str | None] = mapped_column(String(128), default=None)
    idempotency_key: Mapped[str] = mapped_column(String(64))
    status: Mapped[PaymentStatus] = mapped_column(String(16), default="pending")
    checkout: Mapped[dict[str, Any] | None] = mapped_column(JSON(none_as_null=True), default=None)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=lambda: datetime.now(UTC))
    paid_at: Mapped[datetime | None] = mapped_column(UtcDateTime(), default=None)
