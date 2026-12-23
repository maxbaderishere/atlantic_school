"""The PayPal of the tests: a server kept in memory behind ``httpx.MockTransport``.

It answers like the sandbox does (``docs/PLAN_school_account.md``, section 5). The test does what the
payer and the PayPal dashboard would do (``approve``, ``void``, ``take_money``...) and breaks the
connection (``fail``). Money taken and given back is counted in ``captures`` and ``refunds``.
"""

import asyncio
import base64
import json
import re
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any, Literal
from urllib.parse import parse_qs

import httpx

SANDBOX_HOST = "api-m.sandbox.paypal.com"
LIVE_HOST = "api-m.paypal.com"

CLIENT_ID = "AbC-client-id-of-the-school"
SECRET = "EfG-secret-of-the-school"
WEBHOOK_ID = "8PT597110X687430L"

SIGNATURE_HEADERS = (
    "paypal-auth-algo",
    "paypal-cert-url",
    "paypal-transmission-id",
    "paypal-transmission-sig",
    "paypal-transmission-time",
)

Operation = Literal["token", "create", "order", "capture", "refund", "show_capture", "verify"]
Fault = int | Literal["connect", "timeout", "not_json"]
"""An HTTP status of a failure of PayPal's own, a broken connection or a page instead of JSON."""

_ROUTES: tuple[tuple[str, str, Operation], ...] = (
    ("POST", r"/v1/oauth2/token", "token"),
    ("POST", r"/v2/checkout/orders", "create"),
    ("GET", r"/v2/checkout/orders/([A-Z0-9]+)", "order"),
    ("POST", r"/v2/checkout/orders/([A-Z0-9]+)/capture", "capture"),
    ("GET", r"/v2/payments/captures/([A-Z0-9]+)", "show_capture"),
    ("POST", r"/v2/payments/captures/([A-Z0-9]+)/refund", "refund"),
    ("POST", r"/v1/notifications/verify-webhook-signature", "verify"),
)


@dataclass
class Capture:
    """Money PayPal took, or tried to take, for an order."""

    id: str
    status: str
    amount: dict[str, str]
    custom_id: str
    order_id: str

    def body(self) -> dict[str, Any]:
        return {"id": self.id, "status": self.status, "amount": self.amount, "custom_id": self.custom_id}


@dataclass
class Order:
    """An order as PayPal knows it."""

    id: str
    status: str
    amount: dict[str, str]
    custom_id: str
    description: str
    capture: Capture | None = None


@dataclass
class _Failure:
    operation: Operation | None
    fault: Fault
    times: int | None
    after_effect: bool


@dataclass
class FakePayPal:
    """A PayPal a test drives.

    Attributes:
        host: The only address it answers at.
        links_host: The address in the links of its answers and events.
        token_lifetime: ``expires_in`` of the tokens it gives.
        capture_status: The status a capture gets.
        capture_issue: While set, a capture is refused with this 422 issue.
        refund_status: The status a refund gets; the money is back only when it is ``COMPLETED``.
        requests: Every request received.
        captures: The ids of the captures made: each one is money taken.
        refunds: The ids of the refunds made: each one is money given back.
    """

    host: str = SANDBOX_HOST
    links_host: str = SANDBOX_HOST
    token_lifetime: int = 32_400
    capture_status: str = "COMPLETED"
    capture_issue: str | None = None
    refund_status: str = "COMPLETED"
    requests: list[httpx.Request] = field(default_factory=list)
    orders: dict[str, Order] = field(default_factory=dict)
    captures: list[str] = field(default_factory=list)
    refunds: list[str] = field(default_factory=list)
    issued_tokens: list[str] = field(default_factory=list)
    _live_tokens: set[str] = field(default_factory=set)
    _done: dict[tuple[Operation, str], tuple[int, dict[str, Any]]] = field(default_factory=dict)
    _failures: list[_Failure] = field(default_factory=list)
    _before: list[tuple[Operation, Callable[[], object]]] = field(default_factory=list)
    _signed: dict[str, tuple[dict[str, str], bytes]] = field(default_factory=dict)

    @property
    def transport(self) -> httpx.MockTransport:
        return httpx.MockTransport(self._handle)

    def calls(self, operation: Operation) -> list[httpx.Request]:
        """Return the requests of one kind, in their order."""
        return [request for request in self.requests if self._route(request)[0] == operation]

    # What the payer, the dashboard and the network do

    def approve(self, order_id: str) -> None:
        """The payer agrees on PayPal's page; no money has moved yet."""
        self.orders[order_id].status = "APPROVED"

    def void(self, order_id: str) -> None:
        self.orders[order_id].status = "VOIDED"

    def forget(self, order_id: str) -> None:
        del self.orders[order_id]

    def take_money(self, order_id: str, status: str = "COMPLETED") -> None:
        """Capture the order past the provider under test."""
        order = self.orders[order_id]
        order.status = "COMPLETED"
        order.capture = Capture(
            f"3C{len(self.captures) + 1:015d}", status, dict(order.amount), order.custom_id, order_id
        )
        self.captures.append(order.capture.id)

    def give_money_back(self, order_id: str) -> None:
        """Refund the capture of the order, as a person in the PayPal dashboard would."""
        capture = self.orders[order_id].capture
        assert capture is not None
        capture.status = "REFUNDED"
        self.refunds.append(f"1JU{len(self.refunds) + 1:014d}")

    def revoke_tokens(self) -> None:
        """Stop accepting the tokens given so far."""
        self._live_tokens.clear()

    def fail(
        self,
        operation: Operation | None,
        fault: Fault = 500,
        *,
        times: int | None = None,
        after_effect: bool = False,
    ) -> None:
        """Make requests fail.

        Args:
            operation: Which ones; None for all of them.
            fault: How.
            times: This many of them; None for all from now on.
            after_effect: The work is done and only the answer is lost.
        """
        self._failures.append(_Failure(operation, fault, times, after_effect))

    def before(self, operation: Operation, action: Callable[[], object]) -> None:
        """Do something just before the next request of this kind is handled."""
        self._before.append((operation, action))

    # Notifications

    def order_approved_event(self, order_id: str) -> dict[str, Any]:
        return self._event("CHECKOUT.ORDER.APPROVED", "checkout-order", self._order_body(order_id))

    def capture_event(self, order_id: str, kind: str = "COMPLETED") -> dict[str, Any]:
        capture = self.orders[order_id].capture
        assert capture is not None
        resource = capture.body() | {"supplementary_data": {"related_ids": {"order_id": order_id}}}
        return self._event(f"PAYMENT.CAPTURE.{kind}", "capture", resource)

    def refund_event(self, order_id: str) -> dict[str, Any]:
        """The resource is the refund: only its ``up`` link leads to the order."""
        capture = self.orders[order_id].capture
        assert capture is not None
        base = f"https://{self.links_host}/v2/payments"
        resource = {
            "id": "1JU08902781691411",
            "status": "COMPLETED",
            "amount": capture.amount,
            "custom_id": capture.custom_id,
            "links": [
                {"href": f"{base}/refunds/1JU08902781691411", "rel": "self", "method": "GET"},
                {"href": f"{base}/captures/{capture.id}", "rel": "up", "method": "GET"},
            ],
        }
        return self._event("PAYMENT.CAPTURE.REFUNDED", "refund", resource)

    def notification(self, event: dict[str, Any]) -> tuple[dict[str, str], bytes]:
        """Return the headers and the body of a notification PayPal signed.

        The body is laid out as no JSON library would lay it out again, so a body that was parsed and
        written anew does not pass the verification.
        """
        body = json.dumps(event, ensure_ascii=False, separators=(",  ", " :   ")).encode()
        number = len(self._signed) + 1
        headers = {
            "paypal-auth-algo": "SHA256withRSA",
            "paypal-cert-url": f"https://api.sandbox.paypal.com/v1/notifications/certs/CERT-{number}",
            "paypal-transmission-id": f"69cd13f0-d67a-11e5-baa3-{number:012d}",
            "paypal-transmission-sig": f"c2lnbmF0dXJl{number}==",
            "paypal-transmission-time": "2026-12-23T12:00:00Z",
        }
        self._signed[headers["paypal-transmission-id"]] = (headers, body)
        return headers | {"content-type": "application/json"}, body

    def _event(self, event_type: str, resource_type: str, resource: dict[str, Any]) -> dict[str, Any]:
        return {
            "id": "WH-58D329510W468432D-8HN650336L201105X",
            "event_version": "1.0",
            "resource_type": resource_type,
            "event_type": event_type,
            "summary": "Pagamento de R$ 550,00 — concluído",
            "resource": resource,
        }

    # The server

    def _route(self, request: httpx.Request) -> tuple[Operation | None, str]:
        path = request.url.raw_path.decode()
        for method, pattern, operation in _ROUTES:
            found = re.fullmatch(pattern, path)
            if found and request.method == method:
                return operation, found.group(1) if found.groups() else ""
        return None, ""

    async def _handle(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        await asyncio.sleep(0)  # lets concurrent calls of the provider interleave, as a network does
        operation, target = self._route(request)
        if request.url.scheme != "https" or request.url.host != self.host or operation is None:
            return _problem(404, "RESOURCE_NOT_FOUND", "INVALID_RESOURCE_ID")
        for item in [item for item in self._before if item[0] == operation]:
            self._before.remove(item)
            item[1]()
        failure = self._next_failure(operation)
        if failure is None:
            return self._answer(operation, target, request)
        if failure.after_effect:
            self._answer(operation, target, request)
        return self._broken(failure.fault, request)

    def _next_failure(self, operation: Operation) -> _Failure | None:
        for failure in self._failures:
            if failure.operation in (None, operation) and failure.times != 0:
                if failure.times is not None:
                    failure.times -= 1
                return failure
        return None

    def _broken(self, fault: Fault, request: httpx.Request) -> httpx.Response:
        if fault == "connect":
            raise httpx.ConnectError("Connection refused", request=request)
        if fault == "timeout":
            raise httpx.ReadTimeout("Timed out", request=request)
        if fault == "not_json":
            return httpx.Response(200, text="<html>Sorry, something went wrong</html>")
        # an error page that repeats what it was sent: none of it may reach a log
        echo = f"{request.headers.get('authorization')} {request.content.decode(errors='replace')}"
        return httpx.Response(fault, json={"name": "INTERNAL_SERVER_ERROR", "message": echo})

    def _answer(self, operation: Operation, target: str, request: httpx.Request) -> httpx.Response:
        if operation == "token":
            return self._token(request)
        authorization = request.headers.get("authorization", "")
        if authorization.removeprefix("Bearer ") not in self._live_tokens:
            return httpx.Response(401, json={"error": "invalid_token"})
        if operation == "verify":
            return self._verify(request)
        if operation == "order":
            if target not in self.orders:
                return _problem(404, "RESOURCE_NOT_FOUND", "INVALID_RESOURCE_ID")
            return httpx.Response(200, json=self._order_body(target))
        if operation == "show_capture":
            order = self._order_of(target)
            if order is None or order.capture is None:
                return _problem(404, "RESOURCE_NOT_FOUND", "INVALID_RESOURCE_ID")
            related = {"related_ids": {"order_id": order.id}}
            return httpx.Response(200, json=order.capture.body() | {"supplementary_data": related})
        return self._change(operation, target, request)

    def _change(self, operation: Operation, target: str, request: httpx.Request) -> httpx.Response:
        """Create, capture or refund. The same ``PayPal-Request-Id`` gets the first result again."""
        request_id = request.headers.get("paypal-request-id")
        key = (operation, f"{target}:{request_id}")
        if request_id and key in self._done:
            status, body = self._done[key]
            return httpx.Response(status, json=body)
        if operation == "create":
            response = self._create(request)
        elif operation == "capture":
            response = self._capture(target)
        else:
            response = self._refund(target)
        if request_id and response.is_success:
            self._done[key] = (response.status_code, response.json())
        return response

    def _token(self, request: httpx.Request) -> httpx.Response:
        basic = base64.b64encode(f"{CLIENT_ID}:{SECRET}".encode()).decode()
        form = parse_qs(request.content.decode())
        if request.headers.get("authorization") != f"Basic {basic}" or form != {
            "grant_type": ["client_credentials"]
        }:
            return httpx.Response(401, json={"error": "invalid_client"})
        token = f"A21AA-token-{len(self.issued_tokens) + 1}"
        self.issued_tokens.append(token)
        self._live_tokens.add(token)
        return httpx.Response(
            200, json={"access_token": token, "token_type": "Bearer", "expires_in": self.token_lifetime}
        )

    def _create(self, request: httpx.Request) -> httpx.Response:
        sent = json.loads(request.content)
        unit = sent["purchase_units"][0]
        value = unit["amount"]["value"]
        if sent["intent"] != "CAPTURE" or not isinstance(value, str) or not re.fullmatch(r"\d+\.\d\d", value):
            return _problem(400, "INVALID_REQUEST", "INVALID_PARAMETER_SYNTAX")
        order = Order(
            id=f"2V043006HG{len(self.orders) + 1:07d}",
            status="PAYER_ACTION_REQUIRED",
            amount=dict(unit["amount"]),
            custom_id=unit["custom_id"],
            description=unit.get("description", ""),
        )
        self.orders[order.id] = order
        return httpx.Response(
            200,
            json={
                "id": order.id,
                "status": order.status,
                "payment_source": {"paypal": {}},
                "links": [
                    self._self_link(order.id),
                    {
                        "href": f"https://www.sandbox.paypal.com/checkoutnow?token={order.id}",
                        "rel": "payer-action",
                        "method": "GET",
                    },
                ],
            },
        )

    def _capture(self, order_id: str) -> httpx.Response:
        order = self.orders.get(order_id)
        if order is None:
            return _problem(404, "RESOURCE_NOT_FOUND", "INVALID_RESOURCE_ID")
        if order.capture is not None:
            return _problem(422, "UNPROCESSABLE_ENTITY", "ORDER_ALREADY_CAPTURED")
        if order.status != "APPROVED":
            return _problem(422, "UNPROCESSABLE_ENTITY", "ORDER_NOT_APPROVED")
        if self.capture_issue is not None:
            return _problem(422, "UNPROCESSABLE_ENTITY", self.capture_issue)
        self.take_money(order_id, self.capture_status)
        assert order.capture is not None
        # unlike GET, the answer to a capture has no amount and no custom_id of the purchase unit
        unit = {"reference_id": "default", "payments": {"captures": [order.capture.body()]}}
        return httpx.Response(
            201,
            json={
                "id": order.id,
                "status": order.status,
                "payment_source": {"paypal": {}},
                "purchase_units": [unit],
                "links": [self._self_link(order.id)],
            },
        )

    def _refund(self, capture_id: str) -> httpx.Response:
        order = self._order_of(capture_id)
        if order is None or order.capture is None:
            return _problem(404, "RESOURCE_NOT_FOUND", "INVALID_RESOURCE_ID")
        if order.capture.status == "REFUNDED":
            return _problem(422, "UNPROCESSABLE_ENTITY", "CAPTURE_FULLY_REFUNDED")
        if self.refund_status != "COMPLETED":
            return httpx.Response(201, json={"id": "1JU00000000000000", "status": self.refund_status})
        self.give_money_back(order.id)
        return httpx.Response(201, json={"id": self.refunds[-1], "status": "COMPLETED"})

    def _verify(self, request: httpx.Request) -> httpx.Response:
        sent = json.loads(request.content)
        headers, body = self._signed.get(sent.get("transmission_id"), ({}, b""))
        genuine = (
            bool(headers)
            and all(
                sent.get(name.removeprefix("paypal-").replace("-", "_")) == headers[name] for name in headers
            )
            and sent.get("webhook_id") == WEBHOOK_ID
            and body in request.content
            and sent.get("webhook_event") == json.loads(body)
        )
        return httpx.Response(200, json={"verification_status": "SUCCESS" if genuine else "FAILURE"})

    def _order_of(self, capture_id: str) -> Order | None:
        return next((o for o in self.orders.values() if o.capture and o.capture.id == capture_id), None)

    def _self_link(self, order_id: str) -> dict[str, str]:
        return {
            "href": f"https://{self.links_host}/v2/checkout/orders/{order_id}",
            "rel": "self",
            "method": "GET",
        }

    def _order_body(self, order_id: str) -> dict[str, Any]:
        order = self.orders[order_id]
        unit: dict[str, Any] = {
            "reference_id": "default",
            "amount": order.amount,
            "payee": {"email_address": "school@business.example.com", "merchant_id": "X5X5X5X5X5X5X"},
            "description": order.description,
            "custom_id": order.custom_id,
        }
        if order.capture is not None:
            unit["payments"] = {"captures": [order.capture.body()]}
        return {
            "id": order.id,
            "intent": "CAPTURE",
            "status": order.status,
            "purchase_units": [unit],
            "create_time": "2026-12-23T12:00:00Z",
            "links": [self._self_link(order.id)],
        }


def _problem(status: int, name: str, issue: str) -> httpx.Response:
    return httpx.Response(
        status,
        json={
            "name": name,
            "details": [{"issue": issue, "description": "What went wrong."}],
            "message": "The requested action could not be performed.",
            "debug_id": "f5b2c1d0a1b2c",
        },
    )
