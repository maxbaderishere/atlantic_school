"""Bodies of the payment endpoints."""

import uuid
from datetime import datetime
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, TypeAdapter, model_validator

from app.core.schemas import EntityId
from app.modules.balance.models import LessonKind
from app.modules.payments.models import PackageLabel
from app.modules.payments.providers.base import Currency, PaymentMethod, PaymentStatus
from app.modules.users.schemas import PersonRef

MIN_PRICE_CENTS = 100
MAX_PRICE_CENTS = 1_000_000

PAYMENTS_PAGE = 50
"""How many payments the admin gets when the page does not say."""

MAX_PAYMENTS_PAGE = 100

PayerEmail = Annotated[
    str,
    StringConstraints(
        max_length=254, pattern=r"^[^@\s\x00-\x1f\x7f]+@[^@\s\x00-\x1f\x7f]+\.[^@\s\x00-\x1f\x7f]+$"
    ),
]
"""An address by its shape only: the provider is the one who writes to it."""


class Package(BaseModel):
    """A package on sale.

    Attributes:
        id: Pass it to buy the package.
        lesson_kind: Which balance the lessons go to.
        lessons: How many lessons.
        label: ``full_course``, ``python_course`` or just ``lessons``: how to name it.
        price_cents: The price of the whole package, in cents.
        currency: ISO 4217 code of the price.
    """

    model_config = ConfigDict(from_attributes=True)

    id: int
    lesson_kind: LessonKind
    lessons: int
    label: PackageLabel
    price_cents: int
    currency: Currency


class AdminPackage(Package):
    """A package as the admin sees it.

    Attributes:
        is_active: On sale.
    """

    is_active: bool


class Shop(BaseModel):
    """What a student can buy and how. Both lists are empty while the school takes no payments.

    Attributes:
        methods: The ways to pay, in the order to show them.
        packages: The packages on sale, in the order to show them.
    """

    methods: list[PaymentMethod]
    packages: list[Package]


class PackageUpdate(BaseModel):
    """What an admin changes in a package; a missing field stays as it is.

    Attributes:
        price_cents: The new price in cents; started payments keep the old one.
        is_active: On sale or not.
    """

    model_config = ConfigDict(extra="forbid")

    price_cents: Annotated[int, Field(strict=True, ge=MIN_PRICE_CENTS, le=MAX_PRICE_CENTS)] | None = None
    is_active: Annotated[bool, Field(strict=True)] | None = None

    @model_validator(mode="after")
    def _no_nulls(self) -> Self:
        if any(getattr(self, name) is None for name in self.model_fields_set):
            raise ValueError("a field that is sent must have a value")
        return self


class PaymentCreate(BaseModel):
    """What to buy and how to pay. There is no amount: the price comes from the package.

    Attributes:
        package_id: The package.
        method: One of the methods on offer.
        payer_email: The payer's address: needed for Pix and cards. Goes to the provider and is not kept.
    """

    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)

    package_id: EntityId
    method: PaymentMethod
    payer_email: PayerEmail | None = Field(default=None, repr=False)

    @model_validator(mode="after")
    def _needs_an_address(self) -> Self:
        if self.method != "paypal" and self.payer_email is None:
            raise ValueError("payer_email is needed for pix and card")
        return self


class PixCheckoutBody(BaseModel):
    """Pix: show the code and draw the QR code from it.

    Attributes:
        copy_paste: The "copia e cola" code.
        expires_at: Until when it can be paid.
    """

    model_config = ConfigDict(from_attributes=True)

    kind: Literal["pix"] = "pix"
    copy_paste: str = Field(repr=False)
    expires_at: datetime


class RedirectCheckoutBody(BaseModel):
    """The provider's own page: open it in the whole tab.

    Attributes:
        url: Its address.
    """

    model_config = ConfigDict(from_attributes=True)

    kind: Literal["redirect"] = "redirect"
    url: str = Field(repr=False)


CheckoutBody = Annotated[PixCheckoutBody | RedirectCheckoutBody, Field(discriminator="kind")]

CHECKOUT = TypeAdapter[PixCheckoutBody | RedirectCheckoutBody](CheckoutBody)
"""Reads the checkout stored with a payment."""


class PaymentSummary(BaseModel):
    """A payment without the way to pay it.

    Attributes:
        public_id: What the payment is known by.
        status: Where it is.
        method: How the payer chose to pay.
        lesson_kind: Which balance the lessons go to.
        lessons: How many lessons were bought.
        label: The name of the package at that moment.
        amount_cents: The price at that moment, in cents.
        currency: ISO 4217 code of the price.
        created_at: When it was started.
        paid_at: When the school learnt that it was paid; null before.
    """

    model_config = ConfigDict(from_attributes=True)

    public_id: uuid.UUID
    status: PaymentStatus
    method: PaymentMethod
    lesson_kind: LessonKind
    lessons: int
    label: PackageLabel
    amount_cents: int
    currency: Currency
    created_at: datetime
    paid_at: datetime | None


class Payment(PaymentSummary):
    """A payment as its student sees it.

    Attributes:
        checkout: How to pay it; null unless the payment is ``pending``, and also while the provider
            has not answered yet (send the same request again).
    """

    checkout: CheckoutBody | None


class AdminPayment(PaymentSummary):
    """A payment as the admin sees it.

    Attributes:
        id: Pass the last one as ``before`` to get older payments.
        student: Whose balance it is for.
        provider: Who takes the money.
    """

    id: int
    student: PersonRef
    provider: str
