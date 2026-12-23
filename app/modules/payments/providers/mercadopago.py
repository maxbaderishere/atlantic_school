"""Mercado Pago: Pix, whose code the school shows itself, and cards on Mercado Pago's own page.

Both are orders of its Orders API, so a payment is looked at and refunded the same way whatever the
payer chose. The number of a card never reaches the school.
"""

import hashlib
import hmac
import logging
import re
from datetime import datetime, timedelta
from decimal import Decimal
from typing import Annotated, Any, Literal, cast

import httpx
from pydantic import AwareDatetime, BaseModel, Field, StringConstraints, TypeAdapter, ValidationError

from app.modules.payments.providers.base import (
    BadSignatureError,
    CreatedPayment,
    Currency,
    Money,
    NoSuchPaymentError,
    PaymentRequest,
    PaymentStatus,
    PixCheckout,
    ProviderError,
    ProviderPayment,
    ProviderUnavailableError,
    RawWebhook,
    RedirectCheckout,
)
from app.modules.payments.providers.http import ProviderApi, as_text

logger = logging.getLogger(__name__)

URL = "https://api.mercadopago.com"

_ID = r"[A-Z0-9]{1,64}"

type _Code = Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9_]{1,80}$")]


class _Method(BaseModel):
    qr_code: str | None = Field(default=None, repr=False)


class _Payment(BaseModel):
    payment_method: _Method = _Method()
    date_of_expiration: AwareDatetime | None = None


class _Transactions(BaseModel):
    payments: list[_Payment] = []


class _Order(BaseModel):
    id: Annotated[str, StringConstraints(pattern=rf"^{_ID}$")]
    status: Literal[
        "created",
        "action_required",
        "processing",
        "in_review",
        "processed",
        "failed",
        "expired",
        "canceled",
        "refunded",
        "charged_back",
    ]
    status_detail: str = ""
    external_reference: str
    total_amount: Decimal = Field(ge=0, decimal_places=2)
    currency: str = "BRL"
    created_date: AwareDatetime | None = None
    checkout_url: str | None = Field(default=None, repr=False)
    transactions: _Transactions = _Transactions()


class _Refund(BaseModel):
    id: str


class _Problem(BaseModel):
    code: _Code


class _Problems(BaseModel):
    errors: list[_Problem]


_PROBLEMS: TypeAdapter[_Problems | _Problem] = TypeAdapter(_Problems | _Problem)

_STATUS: dict[str, PaymentStatus] = {
    "created": "pending",
    "action_required": "pending",
    "processing": "pending",
    "in_review": "pending",
    "processed": "paid",
    "failed": "failed",
    "expired": "expired",
    "canceled": "cancelled",
    "refunded": "refunded",
    "charged_back": "charged_back",
}

_REFUND_IN_WORK = frozenset({"order_refund_already_in_process", "idempotency_key_already_used"})


class MercadoPagoProvider:
    """Takes money through Mercado Pago."""

    name = "mercadopago"

    def __init__(
        self,
        *,
        access_token: str,
        webhook_secret: str | None,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        """Remember the keys; nothing is sent yet.

        Args:
            access_token: The Access Token of the school's application. That of a test account takes
                no real money; Mercado Pago gives no way to tell them apart.
            webhook_secret: The secret signature of the webhook set up in the application. None when
                there is none: every notification is then refused.
            transport: What carries the requests, for tests.
        """
        self._api = ProviderApi("Mercado Pago", URL, codes=_codes, trace="x-request-id", transport=transport)
        self._access_token = access_token
        self._webhook_secret = webhook_secret

    async def create(self, request: PaymentRequest) -> CreatedPayment:
        """Create an order: with a Pix code in it, or with a page for the card."""
        amount = as_text(request.amount)
        lifetime = f"PT{request.expires_in // timedelta(minutes=1)}M"
        body: dict[str, Any] = {
            "type": "online",
            "external_reference": request.key,
            "total_amount": amount,
            "description": request.description,
            "payer": {"email": request.payer_email},
        }
        if request.method == "pix":
            body |= {
                "processing_mode": "automatic",
                "transactions": {
                    "payments": [
                        {
                            "amount": amount,
                            "payment_method": {"id": "pix", "type": "bank_transfer"},
                            "expiration_time": lifetime,
                        }
                    ]
                },
            }
        else:
            body |= {
                "processing_mode": "manual",
                "expiration_time": lifetime,
                "items": [{"title": request.description, "quantity": 1, "unit_price": amount}],
                "config": {
                    "online": _way_back(request.return_url),
                    # a boleto is paid days later, when the order is long over
                    "payment_method": {"not_allowed_types": ["ticket"]},
                },
            }
        response = await self._call("POST", "/v1/orders", key=request.key, json=body)
        order = self._api.read(_Order, response)
        if request.method != "pix":
            if order.checkout_url is None:
                raise ProviderUnavailableError("Mercado Pago gave no page to pay on")
            return CreatedPayment(order.id, RedirectCheckout(url=order.checkout_url))
        payment = next(iter(order.transactions.payments), _Payment())
        expires_at = payment.date_of_expiration or _end(order, request)
        if payment.payment_method.qr_code is None or expires_at is None:
            raise ProviderUnavailableError("Mercado Pago gave no Pix code")
        return CreatedPayment(
            order.id, PixCheckout(copy_paste=payment.payment_method.qr_code, expires_at=expires_at)
        )

    async def fetch(self, external_id: str) -> ProviderPayment:
        """Return the payment as its order says."""
        return _payment(await self._order(external_id))

    async def refund(self, external_id: str, *, key: str) -> ProviderPayment:
        """Give the money back. It stays ``paid`` while the refund is on its way."""
        order = await self._order(external_id)
        if order.status == "refunded" or _payment(order).status == "charged_back":
            return _payment(order)
        response = await self._call("POST", f"/v1/orders/{order.id}/refund", key=key)
        if response.status_code != 409:
            self._api.read(_Refund, response)
            return _payment(await self._order(order.id))
        payment = _payment(await self._order(order.id))
        if payment.status != "refunded" and not _codes(response) & _REFUND_IN_WORK:
            self._api.refused(response)
            raise ProviderError("Mercado Pago does not refund this order")
        return payment

    async def read_webhook(self, webhook: RawWebhook) -> str | None:
        """Check the signature, which covers the id in the address but not the body."""
        order_id = webhook.query.get("data.id", "")
        self._verify(webhook, order_id)
        order_id = order_id.upper()  # as the ids of orders are written
        if webhook.query.get("type") != "order" or not re.fullmatch(_ID, order_id):
            return None
        return order_id

    def _verify(self, webhook: RawWebhook, data_id: str) -> None:
        """Raise BadSignatureError unless the secret of the webhook signed this id."""
        if self._webhook_secret is None:
            raise BadSignatureError("There is no secret to check the signature with")
        parts = dict(
            part.strip().split("=", 1)
            for part in webhook.headers.get("x-signature", "").split(",")
            if "=" in part
        )
        request_id, ts, signature = webhook.headers.get("x-request-id"), parts.get("ts"), parts.get("v1")
        if not (data_id and request_id and ts and signature):
            raise BadSignatureError("The notification has no signature")
        # Mercado Pago's own library signs the id as it is, its older documents tell to lower it
        for signed_id in (data_id, data_id.lower()):
            manifest = f"id:{signed_id};request-id:{request_id};ts:{ts};"
            expected = hmac.new(self._webhook_secret.encode(), manifest.encode(), hashlib.sha256).hexdigest()
            if hmac.compare_digest(expected.encode(), signature.encode()):
                return
        # a stranger's, or the settings are wrong: then Mercado Pago's own are refused too
        logger.warning("A notification is not signed with MERCADOPAGO_WEBHOOK_SECRET")
        raise BadSignatureError("The notification is not signed by Mercado Pago")

    async def _order(self, order_id: str) -> _Order:
        """Return the order as it is now."""
        if not re.fullmatch(_ID, order_id):
            raise NoSuchPaymentError("It is not an id of a Mercado Pago order")
        response = await self._call("GET", f"/v1/orders/{order_id}")
        if response.status_code == 404 and "order_not_found" in _codes(response):
            raise NoSuchPaymentError("Mercado Pago has no such order")
        return self._api.read(_Order, response)

    async def _call(
        self, method: Literal["GET", "POST"], path: str, *, key: str | None = None, **request: Any
    ) -> httpx.Response:
        """Send a request with the school's token; the same key again gets the first result again."""
        headers = {"Authorization": f"Bearer {self._access_token}"}
        if key is not None:
            headers["X-Idempotency-Key"] = key
        return await self._api.send(method, path, headers=headers, **request)


def _way_back(url: str) -> dict[str, str]:
    """Say where the payer comes back to. By itself the page sends them only to a site with HTTPS."""
    way = {"success_url": url, "failure_url": url, "pending_url": url}
    return way | {"auto_return": "approved"} if url.startswith("https://") else way


def _end(order: _Order, request: PaymentRequest) -> datetime | None:
    return order.created_date and order.created_date + request.expires_in


def _codes(response: httpx.Response) -> set[str]:
    """Return Mercado Pago's codes of why it refused."""
    try:
        problems = _PROBLEMS.validate_json(response.content)
    except ValidationError:
        return set()
    return (
        {problem.code for problem in problems.errors} if isinstance(problems, _Problems) else {problems.code}
    )


def _payment(order: _Order) -> ProviderPayment:
    status = _STATUS[order.status]
    if order.status in ("failed", "canceled") and order.status_detail == "expired":
        status = "expired"
    if order.status == "charged_back" and order.status_detail == "reimbursed":
        status = "paid"  # the dispute is won, the school has the money
    # an amount in another currency is passed on as it is: the service compares it with its own
    money = Money(int(order.total_amount * 100), cast(Currency, order.currency))
    return ProviderPayment(order.id, order.external_reference, money, status)
