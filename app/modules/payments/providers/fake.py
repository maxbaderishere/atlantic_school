"""A provider that takes no money: for a developer's own site (``PAYMENTS_FAKE``).

Every payment becomes paid by itself a few seconds after it was started, and the service learns it
from its regular check. A site served over HTTPS refuses to start with it: it gives lessons for free.
"""

from datetime import UTC, datetime, timedelta

from app.modules.payments.providers.base import (
    BadSignatureError,
    CreatedPayment,
    Money,
    NoSuchPaymentError,
    PaymentRequest,
    PixCheckout,
    ProviderPayment,
    RawWebhook,
    RedirectCheckout,
)

PAID_AFTER = timedelta(seconds=10)
"""How long the page has to show that it waits."""


class FakeProvider:
    """Stands in for a provider. The id of a payment holds its key and amount, so after a restart of
    the server it is still known, and by then paid."""

    name = "fake"

    def __init__(self) -> None:
        """Start with no payments."""
        self._started: dict[str, datetime] = {}
        self._refunded: set[str] = set()

    async def create(self, request: PaymentRequest) -> CreatedPayment:
        """Start the clock of the payment; the provider's page is the page to come back to."""
        external_id = f"{request.key}.{request.amount.cents}"
        started = self._started.setdefault(external_id, datetime.now(UTC))
        if request.method == "pix":
            return CreatedPayment(
                external_id,
                PixCheckout(copy_paste=f"FAKE-PIX-{request.key}", expires_at=started + request.expires_in),
            )
        return CreatedPayment(external_id, RedirectCheckout(url=request.return_url))

    async def fetch(self, external_id: str) -> ProviderPayment:
        """Return the payment: paid once its time has come."""
        key, _, cents = external_id.rpartition(".")
        if not key or not cents.isdecimal():
            raise NoSuchPaymentError("The fake provider has no such payment")
        started = self._started.get(external_id)
        waits = started is not None and datetime.now(UTC) - started < PAID_AFTER
        status = "refunded" if external_id in self._refunded else "pending" if waits else "paid"
        return ProviderPayment(external_id, key, Money(int(cents)), status)

    async def refund(self, external_id: str, *, key: str) -> ProviderPayment:
        """Mark the payment refunded."""
        self._refunded.add(external_id)
        return await self.fetch(external_id)

    async def read_webhook(self, webhook: RawWebhook) -> str | None:
        """Refuse it: this provider sends none, so it comes from a stranger."""
        raise BadSignatureError("The fake provider sends no notifications")
