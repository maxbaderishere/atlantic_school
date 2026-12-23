"""The payment provider of the tests: payments kept in memory, moved and broken by the test.

It follows ``PaymentProvider`` (``app/modules/payments/providers/base.py``) and is put into the
application with ``app.dependency_overrides[get_payment_providers]``. A test may have several, each with
its own name, signature and payments.
"""

import hashlib
import hmac
import json
from dataclasses import dataclass, replace
from datetime import UTC, datetime
from typing import Literal, cast

from app.modules.payments.providers.base import (
    BadSignatureError,
    CreatedPayment,
    Currency,
    Money,
    NoSuchPaymentError,
    PaymentRequest,
    PaymentStatus,
    PixCheckout,
    ProviderPayment,
    ProviderUnavailableError,
    RawWebhook,
    RedirectCheckout,
)

SIGNATURE_HEADER = "x-fake-signature"
WEBHOOK_SECRET = "fake-webhook-secret"

Operation = Literal["create", "fetch", "refund", "webhook"]


def sign(body: bytes, provider: str = "fake") -> str:
    """Return the signature this provider puts on a notification with this body."""
    return hmac.new(f"{WEBHOOK_SECRET}:{provider}".encode(), body, hashlib.sha256).hexdigest()


def notification(external_id: str | None, provider: str = "fake") -> tuple[dict[str, str], bytes]:
    """Return the headers and the body of a signed notification.

    Args:
        external_id: The payment it is about; None for an event that is not about a payment.
        provider: The name of the provider that signs it.
    """
    event = {"type": "test"} if external_id is None else {"type": "payment", "id": external_id}
    body = json.dumps(event).encode()
    return {SIGNATURE_HEADER: sign(body, provider), "content-type": "application/json"}, body


@dataclass
class _Outage:
    operation: Operation | None
    times: int | None
    after_effect: bool


class FakeProvider:
    """A provider a test drives: Pix gets a code, cards and PayPal the provider's own page.

    Attributes:
        name: The end of its webhook address; its ids start with it.
        created: The request of every ``create`` call, in order, failed calls included.
        fetched: The ``external_id`` of every ``fetch`` call, in order.
        refunds: ``(external_id, key)`` of every ``refund`` call, in order.
        payments: Every payment the provider has, by ``external_id``.
        checkouts: How each payment made by ``create`` is paid, by ``external_id``.
    """

    def __init__(self, name: str = "fake") -> None:
        self.name = name
        self.created: list[PaymentRequest] = []
        self.fetched: list[str] = []
        self.refunds: list[tuple[str, str]] = []
        self.payments: dict[str, ProviderPayment] = {}
        self.checkouts: dict[str, PixCheckout | RedirectCheckout] = {}
        self._ids_by_key: dict[str, str] = {}
        self._tampered: dict[str, dict[str, object]] = {}
        self._outage: _Outage | None = None

    # --- What the service calls ---

    async def create(self, request: PaymentRequest) -> CreatedPayment:
        self.created.append(request)
        lost = self._failure("create")
        if lost is False:
            raise ProviderUnavailableError("The fake provider is down")
        external_id = self._ids_by_key.get(request.key)
        if external_id is None:
            external_id = self._add(request.key, request.amount, "pending")
            self._ids_by_key[request.key] = external_id
            if request.method != "pix":
                self.checkouts[external_id] = RedirectCheckout(url=f"https://fake.test/pay/{external_id}")
            else:
                self.checkouts[external_id] = PixCheckout(
                    copy_paste=f"pix-code-{request.key}",
                    expires_at=datetime.now(UTC).replace(microsecond=0) + request.expires_in,
                )
        if lost:
            raise ProviderUnavailableError("The answer of the fake provider was lost")
        return CreatedPayment(external_id=external_id, checkout=self.checkouts[external_id])

    async def fetch(self, external_id: str) -> ProviderPayment:
        self.fetched.append(external_id)
        if self._failure("fetch") is not None:
            raise ProviderUnavailableError("The fake provider is down")
        payment = self._get(external_id)
        changes = self._tampered.get(external_id, {})
        amount = Money(
            cents=cast(int, changes.get("cents", payment.amount.cents)),
            currency=cast(Currency, changes.get("currency", payment.amount.currency)),
        )
        return replace(payment, amount=amount, key=cast(str, changes.get("key", payment.key)))

    async def refund(self, external_id: str, *, key: str) -> ProviderPayment:
        self.refunds.append((external_id, key))
        lost = self._failure("refund")
        if lost is False:
            raise ProviderUnavailableError("The fake provider is down")
        self.become(external_id, "refunded")
        if lost:
            raise ProviderUnavailableError("The answer of the fake provider was lost")
        return self.payments[external_id]

    async def read_webhook(self, webhook: RawWebhook) -> str | None:
        if self._failure("webhook") is not None:
            raise ProviderUnavailableError("The fake provider cannot check the signature now")
        signature = webhook.headers.get(SIGNATURE_HEADER, "")
        if not hmac.compare_digest(signature, sign(webhook.body, self.name)):
            raise BadSignatureError("Not signed by the fake provider")
        event = json.loads(webhook.body)
        return event["id"] if event["type"] == "payment" else None

    # --- What the test does ---

    def external_id_of(self, key: str) -> str:
        """Return the id of the payment created with this key."""
        return self._ids_by_key[key]

    def become(self, external_id: str, status: PaymentStatus) -> None:
        """Move the payment to a status: paid, expired, refunded, charged back and so on."""
        self.payments[external_id] = replace(self._get(external_id), status=status)

    def tamper(
        self,
        external_id: str,
        *,
        cents: int | None = None,
        currency: str | None = None,
        key: str | None = None,
    ) -> None:
        """Make ``fetch`` of this payment answer with another amount, currency or key.

        Without any of them it answers truthfully again.
        """
        changes = {"cents": cents, "currency": currency, "key": key}
        self._tampered[external_id] = {name: value for name, value in changes.items() if value is not None}

    def add_foreign_payment(
        self, key: str, cents: int = 100, status: PaymentStatus = "paid", external_id: str | None = None
    ) -> str:
        """Add a payment the service did not create here and return its id."""
        return self._add(key, Money(cents), status, external_id)

    def forget(self, external_id: str) -> None:
        """Drop the payment, as a provider does with one nobody has paid for long."""
        del self.payments[external_id]

    def break_down(
        self, operation: Operation | None = None, *, times: int | None = 1, after_effect: bool = False
    ) -> None:
        """Make calls raise ``ProviderUnavailableError``.

        Args:
            operation: Which calls fail; None for any of them.
            times: How many of them; None until ``recover``.
            after_effect: The payment is created or refunded, and only the answer is lost.
        """
        self._outage = _Outage(operation, times, after_effect)

    def recover(self) -> None:
        """Answer again."""
        self._outage = None

    # --- Inside ---

    def _add(self, key: str, amount: Money, status: PaymentStatus, external_id: str | None = None) -> str:
        external_id = external_id or f"{self.name}-{len(self.payments) + 1}"
        self.payments[external_id] = ProviderPayment(external_id, key, amount, status)
        return external_id

    def _get(self, external_id: str) -> ProviderPayment:
        if external_id not in self.payments:
            raise NoSuchPaymentError("The fake provider has no such payment")
        return self.payments[external_id]

    def _failure(self, operation: Operation) -> bool | None:
        """Return None if this call goes well, else whether it fails only after its effect."""
        outage = self._outage
        if outage is None or outage.operation not in (None, operation):
            return None
        if outage.times is not None:
            outage.times -= 1
            if outage.times == 0:
                self._outage = None
        return outage.after_effect
