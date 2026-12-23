"""PayPal: the payer agrees on PayPal's own page, and the money is taken inside ``fetch``.

An order the payer agreed to (``APPROVED``) is not money yet: ``fetch`` captures it. PayPal captures an
order once, whoever asks and however often, so looking at a payment again is always safe.

Everything the service learns comes from the order itself, read anew each time. What PayPal says in
an error stays here: it may repeat what it was sent.
"""

import asyncio
import json
import logging
import re
import time
from decimal import Decimal
from typing import Annotated, Any, Literal, cast

import httpx
from pydantic import BaseModel, Field, StringConstraints, ValidationError

from app.modules.payments.providers.base import (
    BadSignatureError,
    CreatedPayment,
    Currency,
    Money,
    NoSuchPaymentError,
    PaymentRequest,
    PaymentStatus,
    ProviderError,
    ProviderPayment,
    ProviderUnavailableError,
    RawWebhook,
    RedirectCheckout,
)

logger = logging.getLogger(__name__)

LIVE_URL = "https://api-m.paypal.com"
SANDBOX_URL = "https://api-m.sandbox.paypal.com"

TIMEOUT = httpx.Timeout(10.0)
"""PayPal waits 30 seconds for the answer to a notification, and checking one takes a few requests."""

TOKEN_MARGIN = 60.0
"""Seconds before its end when a token is no longer used: it must live through the request."""

MAX_DESCRIPTION = 127
"""Longest description of an order PayPal takes."""

_ID = r"[A-Z0-9]{1,36}"
_CAPTURE_LINK = re.compile(rf"/v2/payments/captures/({_ID})\Z")

SIGNATURE_HEADERS = ("auth_algo", "cert_url", "transmission_id", "transmission_sig", "transmission_time")
"""Fields of the check of a signature; each comes in the header ``PAYPAL-...`` of the same name."""

type PayPalId = Annotated[str, StringConstraints(pattern=rf"^{_ID}$")]


class _Token(BaseModel):
    access_token: str
    expires_in: float


class _Link(BaseModel):
    href: str
    rel: str


class _NewOrder(BaseModel):
    id: PayPalId
    links: list[_Link]


class _Amount(BaseModel):
    currency_code: str
    value: Decimal = Field(ge=0, decimal_places=2)


class _Capture(BaseModel):
    id: PayPalId
    status: Literal["COMPLETED", "PARTIALLY_REFUNDED", "REFUNDED", "PENDING", "DECLINED", "FAILED"]
    amount: _Amount


class _Payments(BaseModel):
    captures: list[_Capture] = []


class _PurchaseUnit(BaseModel):
    amount: _Amount
    custom_id: str
    payments: _Payments = _Payments()


class _Order(BaseModel):
    id: PayPalId
    status: Literal["CREATED", "SAVED", "PAYER_ACTION_REQUIRED", "APPROVED", "COMPLETED", "VOIDED"]
    purchase_units: list[_PurchaseUnit] = Field(min_length=1, max_length=1)

    @property
    def unit(self) -> _PurchaseUnit:
        """What is paid for: the school's orders have one."""
        return self.purchase_units[0]

    @property
    def capture(self) -> _Capture | None:
        """The money taken for the order, before any attempt that failed; None if nobody tried."""
        captures = self.unit.payments.captures
        return min(captures, key=lambda capture: _ORDER_OF_CAPTURES.index(capture.status), default=None)


class _RelatedIds(BaseModel):
    order_id: PayPalId


class _SupplementaryData(BaseModel):
    related_ids: _RelatedIds


class _AboutOrder(BaseModel):
    """A capture, on its own or in a notification: it names its order."""

    supplementary_data: _SupplementaryData


class _Identified(BaseModel):
    id: PayPalId


class _Linked(BaseModel):
    links: list[_Link]


class _Event(BaseModel):
    event_type: str
    resource: dict[str, Any]


class _Refund(BaseModel):
    id: PayPalId
    status: Literal["COMPLETED", "PENDING", "FAILED", "CANCELLED"]


class _Verification(BaseModel):
    verification_status: Literal["SUCCESS", "FAILURE"]


class _Detail(BaseModel):
    issue: Annotated[str, StringConstraints(pattern=r"^[A-Z0-9_]{1,80}$")]


class _Problem(BaseModel):
    name: str
    details: list[_Detail] = []


_CAPTURE_STATUS: dict[str, PaymentStatus] = {
    "COMPLETED": "paid",
    "PARTIALLY_REFUNDED": "paid",
    "REFUNDED": "refunded",
    "PENDING": "pending",
    "DECLINED": "failed",
    "FAILED": "failed",
}
_ORDER_OF_CAPTURES = tuple(_CAPTURE_STATUS)

_NOT_TAKEN = frozenset({"ORDER_NOT_APPROVED", "INSTRUMENT_DECLINED", "ORDER_ALREADY_CAPTURED"})
"""Usual reasons not to capture: the payer has more to do on PayPal's page, or it is done already."""


class PayPalProvider:
    """Takes money through PayPal."""

    name = "paypal"

    def __init__(
        self,
        *,
        client_id: str,
        secret: str,
        webhook_id: str | None,
        sandbox: bool = True,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        """Remember the keys; nothing is sent yet.

        Args:
            client_id: The id of the school's application at PayPal.
            secret: Its secret.
            webhook_id: The id of the webhook set up in the application: signatures are made for it.
                None when there is none: every notification is then refused.
            sandbox: Use PayPal's sandbox, where money is not real.
            transport: What carries the requests, for tests.
        """
        self._url = SANDBOX_URL if sandbox else LIVE_URL
        self._auth = httpx.BasicAuth(client_id, secret)
        self._webhook_id = webhook_id
        self._transport = transport
        self._tls = httpx.create_ssl_context()
        self._token: str | None = None
        self._token_until = 0.0
        self._token_lock = asyncio.Lock()

    async def create(self, request: PaymentRequest) -> CreatedPayment:
        """Create an order. The payer's address is not passed on: PayPal knows who signs in."""
        response = await self._call(
            "POST",
            "/v2/checkout/orders",
            request_id=request.key,
            content={
                "intent": "CAPTURE",
                "purchase_units": [
                    {
                        "amount": {"currency_code": request.amount.currency, "value": _text(request.amount)},
                        "custom_id": request.key,
                        "description": request.description[:MAX_DESCRIPTION],
                    }
                ],
                "payment_source": {
                    "paypal": {
                        "experience_context": {
                            "locale": "pt-BR",
                            "shipping_preference": "NO_SHIPPING",
                            "user_action": "PAY_NOW",
                            "return_url": request.return_url,
                            "cancel_url": request.return_url,
                        }
                    }
                },
            },
        )
        order = _read(_NewOrder, response)
        page = next((link.href for link in order.links if link.rel == "payer-action"), None)
        if page is None:
            raise ProviderUnavailableError("PayPal gave no page to pay on")
        return CreatedPayment(order.id, RedirectCheckout(url=page))

    async def fetch(self, external_id: str) -> ProviderPayment:
        """Return the payment; take the money first if the payer has agreed and nobody has taken it."""
        order = await self._order(external_id)
        if order.status == "APPROVED" and order.capture is None:
            await self._capture(order.id)
            order = await self._order(order.id)
        return _payment(order)

    async def refund(self, external_id: str, *, key: str) -> ProviderPayment:
        """Give the money back. It stays ``paid`` while the refund is on its way."""
        order = await self._order(external_id)
        capture = order.capture
        if capture is None:
            raise ProviderError("PayPal has taken no money for the order")
        if capture.status == "REFUNDED":
            return _payment(order)
        response = await self._call(
            "POST", f"/v2/payments/captures/{capture.id}/refund", request_id=key, content={}
        )
        if response.status_code != 422 or "CAPTURE_FULLY_REFUNDED" not in _issues(response):
            refund = _read(_Refund, response)
            if refund.status in ("FAILED", "CANCELLED"):
                logger.warning("PayPal did not refund order %s: %s", order.id, refund.status)
                raise ProviderError("PayPal did not make the refund")
        return _payment(await self._order(order.id))

    async def read_webhook(self, webhook: RawWebhook) -> str | None:
        """Let PayPal check the signature, then find the order the event is about."""
        await self._verify(webhook)
        try:
            event = _Event.model_validate_json(webhook.body)
        except ValidationError:
            return None
        if event.event_type.startswith("CHECKOUT.ORDER."):
            order = _part(_Identified, event.resource)
            return order and order.id
        if not event.event_type.startswith("PAYMENT.CAPTURE."):
            return None
        if "supplementary_data" in event.resource:
            about = _part(_AboutOrder, event.resource)
            return about and about.supplementary_data.related_ids.order_id
        return await self._order_of_capture(event)

    async def _verify(self, webhook: RawWebhook) -> None:
        """Raise BadSignatureError unless PayPal says that it sent this very body."""
        if self._webhook_id is None:
            raise BadSignatureError("There is no webhook to check the signature for")
        headers = {
            name: webhook.headers.get(f"paypal-{name.replace('_', '-')}") for name in SIGNATURE_HEADERS
        }
        if not all(headers.values()):
            raise BadSignatureError("The notification has no signature")
        try:
            body = webhook.body.decode("utf-8")
            is_object = isinstance(json.loads(body), dict)
        except ValueError, RecursionError:
            is_object = False
        if not is_object:
            raise BadSignatureError("The notification is not JSON")
        # The signature is made over the bytes of the body, so it goes on as it came. It is one whole
        # JSON object (checked above), so nothing in it can pose as another field of the request.
        fields = json.dumps(headers | {"webhook_id": self._webhook_id})
        content = fields[:-1].encode() + b', "webhook_event": ' + webhook.body + b"}"
        response = await self._call("POST", "/v1/notifications/verify-webhook-signature", content=content)
        if response.status_code in (400, 422):
            raise BadSignatureError("PayPal cannot read the signature")
        if _read(_Verification, response).verification_status != "SUCCESS":
            # a stranger's, or the settings are wrong: then PayPal's own are refused too
            logger.warning("A notification is not signed for the webhook in PAYPAL_WEBHOOK_ID")
            raise BadSignatureError("The notification is not signed by PayPal")

    async def _order_of_capture(self, event: _Event) -> str | None:
        """Return the order of an event that does not name it: the capture does.

        The event is about the capture itself or about its refund, which has a link up to the capture.
        """
        linked = _part(_Linked, event.resource)
        ups = [_CAPTURE_LINK.search(link.href) for link in linked.links if link.rel == "up"] if linked else []
        capture_id = next((found[1] for found in ups if found), None)
        if capture_id is None and not event.event_type.endswith((".REFUNDED", ".REVERSED")):
            capture = _part(_Identified, event.resource)
            capture_id = capture and capture.id
        if capture_id is None:
            logger.warning("PayPal's event %s does not say what it is about", event.event_type)
            return None
        response = await self._call("GET", f"/v2/payments/captures/{capture_id}")
        if _is_missing(response):
            return None
        return _read(_AboutOrder, response).supplementary_data.related_ids.order_id

    async def _order(self, order_id: str) -> _Order:
        """Return the order as it is now."""
        if not re.fullmatch(_ID, order_id):
            raise NoSuchPaymentError("It is not an id of a PayPal order")
        response = await self._call("GET", f"/v2/checkout/orders/{order_id}")
        if _is_missing(response):
            raise NoSuchPaymentError("PayPal has no such order")
        return _read(_Order, response)

    async def _capture(self, order_id: str) -> None:
        """Take the money. A refusal is no error: the order, read again, tells where the payment is."""
        response = await self._call(
            "POST", f"/v2/checkout/orders/{order_id}/capture", request_id=f"capture-{order_id}", content={}
        )
        if response.status_code != 422:
            _read(_Identified, response)
            return
        issues = _issues(response)
        if not issues & _NOT_TAKEN:
            logger.warning("PayPal did not capture order %s: %s", order_id, ", ".join(sorted(issues)) or "?")

    async def _call(
        self,
        method: Literal["GET", "POST"],
        path: str,
        *,
        content: dict[str, Any] | bytes | None = None,
        request_id: str | None = None,
    ) -> httpx.Response:
        """Send a request; a token PayPal no longer takes is replaced once.

        Args:
            method: The HTTP method.
            path: The path at PayPal, made only of checked ids.
            content: What to send as JSON; bytes are JSON already.
            request_id: The same one again gets the first result again, not a second order or refund.

        Returns:
            The answer, which may refuse the request.

        Raises:
            ProviderUnavailableError: PayPal did not answer, failed, is too busy or refused the keys.
        """
        headers = {"Content-Type": "application/json"}
        if request_id is not None:
            headers["PayPal-Request-Id"] = request_id
        body = json.dumps(content).encode() if isinstance(content, dict) else content
        for _ in range(2):
            token = await self._valid_token()
            headers["Authorization"] = f"Bearer {token}"
            response = await self._send(method, path, headers=headers, content=body)
            if response.status_code != 401:
                return response
            if self._token == token:
                self._token = None
        raise ProviderUnavailableError("PayPal does not take its own token")

    async def _valid_token(self) -> str:
        """Return the token of the application, asking for a new one when there is none or it ends."""
        async with self._token_lock:
            if self._token is None or time.monotonic() >= self._token_until:
                response = await self._send(
                    "POST", "/v1/oauth2/token", data={"grant_type": "client_credentials"}, auth=self._auth
                )
                if response.status_code == 401:
                    logger.warning("PayPal does not know PAYPAL_CLIENT_ID and PAYPAL_SECRET")
                    raise ProviderUnavailableError("PayPal does not know the keys of the school")
                token = _read(_Token, response)
                self._token = token.access_token
                self._token_until = time.monotonic() + token.expires_in - TOKEN_MARGIN
            return self._token

    async def _send(self, method: str, path: str, **request: Any) -> httpx.Response:
        """Send one request and return the answer unless PayPal itself is in trouble."""
        try:
            async with httpx.AsyncClient(
                transport=self._transport, verify=self._tls, timeout=TIMEOUT
            ) as client:
                response = await client.request(method, self._url + path, **request)
        except httpx.HTTPError as exc:
            raise ProviderUnavailableError(f"PayPal did not answer: {type(exc).__name__}") from None
        if response.status_code == 429 or response.is_server_error:
            raise _refused(response)
        return response


def _read[M: BaseModel](model: type[M], response: httpx.Response) -> M:
    """Return the answer as the model; anything else is no answer."""
    if not response.is_success:
        raise _refused(response)
    try:
        return model.model_validate_json(response.content)
    except ValidationError:
        raise ProviderUnavailableError(f"PayPal's answer is not a {model.__name__}") from None


def _part[M: BaseModel](model: type[M], resource: dict[str, Any]) -> M | None:
    """Return the part of an event's resource, or None if it is not there or looks strange."""
    try:
        return model.model_validate(resource)
    except ValidationError:
        return None


def _problem(response: httpx.Response) -> _Problem | None:
    try:
        return _Problem.model_validate_json(response.content)
    except ValidationError:
        return None


def _issues(response: httpx.Response) -> set[str]:
    """Return PayPal's codes of why it refused."""
    problem = _problem(response)
    return {detail.issue for detail in problem.details} if problem else set()


def _is_missing(response: httpx.Response) -> bool:
    """PayPal itself says that it has no such thing, not some server on the way."""
    problem = _problem(response) if response.status_code == 404 else None
    return problem is not None and problem.name == "RESOURCE_NOT_FOUND"


def _refused(response: httpx.Response) -> ProviderUnavailableError:
    """Log the refusal without its text, which may repeat what was sent; the number lets PayPal's
    support find the request."""
    logger.warning(
        "PayPal answered %s to %s %s: %s, debug id %s",
        response.status_code,
        response.request.method,
        response.request.url.path,
        ", ".join(sorted(_issues(response))) or "no reason",
        response.headers.get("paypal-debug-id"),
    )
    return ProviderUnavailableError(f"PayPal answered {response.status_code}")


def _text(amount: Money) -> str:
    return f"{amount.cents // 100}.{amount.cents % 100:02d}"


def _payment(order: _Order) -> ProviderPayment:
    """Say where the payment is: by the money taken, or by the order while nobody took any."""
    capture = order.capture
    if capture is not None:
        amount, status = capture.amount, _CAPTURE_STATUS[capture.status]
    elif order.status == "COMPLETED":
        raise ProviderUnavailableError("PayPal shows a completed order without its money")
    else:
        amount, status = order.unit.amount, "cancelled" if order.status == "VOIDED" else "pending"
    # an amount in another currency is passed on as it is: the service compares it with its own
    money = Money(int(amount.value * 100), cast(Currency, amount.currency_code))
    return ProviderPayment(order.id, order.unit.custom_id, money, cast(PaymentStatus, status))
