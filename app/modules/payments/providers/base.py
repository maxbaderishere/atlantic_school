"""What the payment service expects of a provider. Nothing of a provider's own API leaks through it."""

from collections.abc import Mapping
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Literal, Protocol

Currency = Literal["BRL"]

PaymentMethod = Literal["pix", "card", "paypal"]
"""What the payer chooses. A provider may take several: Mercado Pago takes Pix and cards."""

PaymentStatus = Literal["pending", "paid", "failed", "expired", "cancelled", "refunded", "charged_back"]
"""Where a payment is. ``charged_back``: the payer's bank took the money back."""


class ProviderError(Exception):
    """A provider did not do what it was asked."""


class ProviderUnavailableError(ProviderError):
    """The provider did not answer, or answered with a failure of its own; asking again may help."""


class NoSuchPaymentError(ProviderError):
    """The provider has no such payment, or no longer has it; asking again will not help."""


class BadSignatureError(ProviderError):
    """A webhook is not signed by the provider: anyone could have sent it."""


@dataclass(frozen=True, slots=True)
class Money:
    """An amount of money.

    Attributes:
        cents: Whole cents; money is never a float.
        currency: ISO 4217 code.
    """

    cents: int
    currency: Currency = "BRL"


@dataclass(frozen=True, slots=True)
class PaymentRequest:
    """What to charge.

    Attributes:
        key: The payment's ``public_id``: the idempotency key and the reference the provider gives back.
        method: How the payer wants to pay; one of those the provider was set up for.
        amount: How much.
        description: What the payer sees they are paying for.
        payer_email: The payer's address, always there for Pix and
            cards. Personal data: passed on, never
            stored or logged.
        expires_in: How long the payment can be paid.
        return_url: The page of the school the payer comes back to from the provider's own page.
            Coming back proves nothing: the status comes from ``fetch``.
    """

    key: str
    method: PaymentMethod
    amount: Money
    description: str
    payer_email: str | None = field(repr=False)
    expires_in: timedelta
    return_url: str


@dataclass(frozen=True, slots=True)
class PixCheckout:
    """Pix: the page shows the code and draws the QR code from it.

    Attributes:
        copy_paste: The "copia e cola" code.
        expires_at: Until when it can be paid.
    """

    copy_paste: str = field(repr=False)
    expires_at: datetime


@dataclass(frozen=True, slots=True)
class RedirectCheckout:
    """The provider's own page, opened in the whole tab.

    Attributes:
        url: Its address.
    """

    url: str = field(repr=False)


type Checkout = PixCheckout | RedirectCheckout
"""How the payer pays. The page draws it by its kind, never by the name of the provider."""


@dataclass(frozen=True, slots=True)
class CreatedPayment:
    """A payment the provider waits for.

    Attributes:
        external_id: Its id at the provider.
        checkout: How to pay it.
    """

    external_id: str
    checkout: Checkout


@dataclass(frozen=True, slots=True)
class ProviderPayment:
    """A payment as the provider knows it now.

    Attributes:
        external_id: Its id at the provider.
        key: The ``PaymentRequest.key`` it was created with.
        amount: How much it is for.
        status: Where it is.
    """

    external_id: str
    key: str
    amount: Money
    status: PaymentStatus


@dataclass(frozen=True, slots=True)
class RawWebhook:
    """A webhook as it came, before anything in it is trusted.

    Attributes:
        headers: Its headers, the names in lower case.
        query: Its query parameters.
        body: Its body, byte for byte: signatures are made over it.
    """

    headers: Mapping[str, str] = field(repr=False)
    query: Mapping[str, str]
    body: bytes = field(repr=False)


class PaymentProvider(Protocol):
    """One way to take money.

    Attributes:
        name: Short name in lower case: the end of the webhook address, stored with every payment.
    """

    @property
    def name(self) -> str: ...

    async def create(self, request: PaymentRequest) -> CreatedPayment:
        """Create a payment. The same ``request.key`` again gives the same payment, not a second one.

        Raises:
            ProviderUnavailableError: No usable answer; the payment may have been created.
        """
        ...

    async def fetch(self, external_id: str) -> ProviderPayment:
        """Return the payment as it is now: the only source of a status the service believes.

        A provider that waits for a last step after the payer agreed (PayPal's capture) takes it
        here, so ``paid`` always means that the money has come. Safe to repeat.

        Raises:
            NoSuchPaymentError: It has no such payment: some forget one that nobody has paid.
            ProviderUnavailableError: No usable answer.
        """
        ...

    async def refund(self, external_id: str, *, key: str) -> ProviderPayment:
        """Give all the money back. The same ``key`` again does not refund twice.

        Raises:
            ProviderUnavailableError: No usable answer; the refund may have been made.
        """
        ...

    async def read_webhook(self, webhook: RawWebhook) -> str | None:
        """Check the signature and return the ``external_id`` of the payment it is about.

        Nothing else is taken from a webhook: the status comes from ``fetch``.

        Returns:
            None when the event is not about a payment.

        Raises:
            BadSignatureError: It is not signed by the provider.
            ProviderUnavailableError: The provider itself has to check the signature and did not answer.
        """
        ...


type PaymentProviders = Mapping[PaymentMethod, PaymentProvider]
"""Who takes the money for each method on offer, in the order the page shows them."""
