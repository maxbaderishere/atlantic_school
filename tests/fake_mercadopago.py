"""The Mercado Pago of the tests: its Orders API kept in memory behind ``httpx.MockTransport``.

It answers as the documentation says (``docs/PLAN_school_account.md``, section 5); it has not been
compared with the real sandbox yet.
"""

import hashlib
import hmac
import json
import re
from dataclasses import dataclass, field
from typing import Any, Literal

import httpx

HOST = "api.mercadopago.com"
TOKEN = "APP_USR-token-of-the-school"
WEBHOOK_SECRET = "secret-of-the-webhook"

Operation = Literal["create", "order", "refund"]
Fault = int | Literal["connect", "timeout", "not_json"]


@dataclass
class FakeMercadoPago:
    """A Mercado Pago a test drives.

    Attributes:
        requests: Every request received.
        orders: The orders by their ids, as the answer to GET shows them.
        refunds: The ids of the orders refunded: each one is money given back.
        refund_error: While set, a refund is refused with 409 and this code.
    """

    requests: list[httpx.Request] = field(default_factory=list)
    orders: dict[str, dict[str, Any]] = field(default_factory=dict)
    refunds: list[str] = field(default_factory=list)
    refund_error: str | None = None
    _keys: dict[tuple[str, str], tuple[int, dict[str, Any]]] = field(default_factory=dict)
    _faults: list[tuple[Operation, Fault, bool]] = field(default_factory=list)

    @property
    def transport(self) -> httpx.MockTransport:
        return httpx.MockTransport(self._handle)

    def sent(self, operation: Operation) -> list[httpx.Request]:
        return [request for request in self.requests if self._operation(request)[0] == operation]

    def become(self, order_id: str, status: str, detail: str = "") -> None:
        """Move the order as the payer, their bank or time would."""
        self.orders[order_id] |= {"status": status, "status_detail": detail or status}

    def fail_once(self, operation: Operation, fault: Fault, *, after_effect: bool = False) -> None:
        """Break the next request of this kind; ``after_effect``: the work is done, the answer is lost."""
        self._faults.append((operation, fault, after_effect))

    def notification(self, order_id: str, topic: str = "order") -> tuple[dict[str, str], dict[str, str]]:
        """Return the headers and the query of a notification Mercado Pago signed."""
        request_id, ts = "b6e2c1d0-req", "1742505638683"
        headers = {
            "x-request-id": request_id,
            "x-signature": f"ts={ts},v1={sign(order_id, request_id, ts)}",
        }
        return headers, {"data.id": order_id, "type": topic}

    def _operation(self, request: httpx.Request) -> tuple[Operation | None, str]:
        path = request.url.raw_path.decode()
        if request.method == "POST" and path == "/v1/orders":
            return "create", ""
        if found := re.fullmatch(r"/v1/orders/([A-Z0-9]+)(/refund)?", path):
            if request.method == "GET" and not found[2]:
                return "order", found[1]
            if request.method == "POST" and found[2]:
                return "refund", found[1]
        return None, ""

    def _handle(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        operation, order_id = self._operation(request)
        if operation is None or request.url.scheme != "https" or request.url.host != HOST:
            return _error(404, "not_found")
        fault = next((item for item in self._faults if item[0] == operation), None)
        if fault is None:
            return self._answer(operation, order_id, request)
        self._faults.remove(fault)
        if fault[2]:
            self._answer(operation, order_id, request)
        return _broken(fault[1], request)

    def _answer(self, operation: Operation, order_id: str, request: httpx.Request) -> httpx.Response:
        if request.headers.get("authorization") != f"Bearer {TOKEN}":
            return _error(401, "invalid_credentials")
        if operation != "create" and order_id not in self.orders:
            return _error(404, "order_not_found")
        if operation == "order":
            return httpx.Response(200, json=self.orders[order_id])
        key = request.headers.get("x-idempotency-key", "")
        if not key:
            return _error(400, "empty_required_header")
        if (operation, key) in self._keys:
            status, body = self._keys[operation, key]
            return httpx.Response(status, json=body)
        response = self._create(request) if operation == "create" else self._refund(order_id)
        if response.is_success:
            self._keys[operation, key] = (response.status_code, response.json())
        return response

    def _create(self, request: httpx.Request) -> httpx.Response:
        sent = json.loads(request.content)
        order_id = f"ORD01JQ4S4KY8HWQ6NA5PXB{len(self.orders) + 1:04d}"
        order: dict[str, Any] = {
            "id": order_id,
            "type": "online",
            "processing_mode": sent["processing_mode"],
            "external_reference": sent["external_reference"],
            "total_amount": sent["total_amount"],
            "country_code": "BRA",
            "created_date": "2026-12-23T12:00:00.000Z",
            "last_updated_date": "2026-12-23T12:00:00.000Z",
        }
        if sent["processing_mode"] == "manual":
            if "email" not in sent["payer"]:
                return _error(400, "required_properties")
            page = f"https://www.mercadopago.com.br/checkout/v1/redirect?order_id={order_id}"
            order |= {"status": "created", "status_detail": "created", "checkout_url": page}
        else:
            [payment] = sent["transactions"]["payments"]
            assert payment["amount"] == sent["total_amount"]
            method = payment["payment_method"] | {
                "ticket_url": "https://www.mercadopago.com.br/payments/1/ticket",
                "qr_code": f"00020126580014br.gov.bcb.pix{order_id}",
                "qr_code_base64": "iVBORw0KGgo=",
            }
            shown = {"id": "PAY01", "amount": payment["amount"], "payment_method": method}
            order |= {
                "status": "action_required",
                "status_detail": "waiting_transfer",
                "transactions": {"payments": [shown]},
            }
        self.orders[order_id] = order
        return httpx.Response(201, json=order)

    def _refund(self, order_id: str) -> httpx.Response:
        if self.refund_error is not None:
            return _error(409, self.refund_error)
        if self.orders[order_id]["status"] == "refunded":
            return _error(409, "order_already_refunded")
        if self.orders[order_id]["status"] != "processed":
            return _error(409, "cannot_refund_order")
        self.refunds.append(order_id)
        self.become(order_id, "refunded")
        return httpx.Response(
            201, json={"id": order_id, "status": "processed", "status_detail": "refunded", "transactions": {}}
        )


def sign(order_id: str, request_id: str, ts: str, secret: str = WEBHOOK_SECRET) -> str:
    """Return the signature of a notification."""
    manifest = f"id:{order_id};request-id:{request_id};ts:{ts};"
    return hmac.new(secret.encode(), manifest.encode(), hashlib.sha256).hexdigest()


def _error(status: int, code: str) -> httpx.Response:
    return httpx.Response(status, json={"errors": [{"code": code, "message": "What went wrong."}]})


def _broken(fault: Fault, request: httpx.Request) -> httpx.Response:
    if fault == "connect":
        raise httpx.ConnectError("Connection refused", request=request)
    if fault == "timeout":
        raise httpx.ReadTimeout("Timed out", request=request)
    if fault == "not_json":
        return httpx.Response(200, text="<html>Sorry</html>")
    echo = f"{request.headers.get('authorization')} {request.content.decode(errors='replace')}"
    return httpx.Response(fault, json={"message": echo})
