"""The PayPal provider: an order, the payer's page, the capture inside ``fetch``, refunds and webhooks.

It talks to ``FakePayPal``; no test goes to the network. The provider is found by name, so the tests
are collected before it is written.
"""

import asyncio
import base64
import dataclasses
import importlib
import json
import logging
import traceback
import uuid
from collections.abc import Awaitable, Callable
from datetime import timedelta
from typing import Any

import pytest

from app.modules.payments.providers.base import (
    BadSignatureError,
    Money,
    NoSuchPaymentError,
    PaymentProvider,
    PaymentRequest,
    ProviderError,
    ProviderPayment,
    ProviderUnavailableError,
    RawWebhook,
    RedirectCheckout,
)
from tests.fake_paypal import (
    CLIENT_ID,
    LIVE_HOST,
    SANDBOX_HOST,
    SECRET,
    SIGNATURE_HEADERS,
    WEBHOOK_ID,
    FakePayPal,
    Fault,
    Operation,
)

EMAIL = "parent.of.bob@example.com"
RETURN_URL = "http://school.test/next/account?payment=1"
CENTS = 55_000

FAULTS: list[Fault] = [500, 502, 503, 429, "connect", "timeout", "not_json"]
BAD_IDS = [
    "../../v1/oauth2/token",
    "..",
    "2V043006HG8679342/../../payments",
    "2V043006HG8679342/capture",
    "2V043006HG8679342?fields=x",
    "2V043006HG8679342#x",
    "%2E%2E%2Fx",
    "",
]

Make = Callable[..., PaymentProvider]


@pytest.fixture
def paypal() -> FakePayPal:
    return FakePayPal()


@pytest.fixture
def make(paypal: FakePayPal) -> Make:
    """Return a new provider each time, as after a restart of the server."""
    module = importlib.import_module("app.modules.payments.providers.paypal")

    def build(server: FakePayPal = paypal, *, sandbox: bool = True) -> PaymentProvider:
        return module.PayPalProvider(
            client_id=CLIENT_ID,
            secret=SECRET,
            webhook_id=WEBHOOK_ID,
            sandbox=sandbox,
            transport=server.transport,
        )

    return build


@pytest.fixture
def provider(make: Make) -> PaymentProvider:
    return make()


def wanted(cents: int = CENTS) -> PaymentRequest:
    return PaymentRequest(
        key=str(uuid.uuid4()),
        method="paypal",
        amount=Money(cents),
        description="Atlantic School: 10 aulas em grupo",
        payer_email=EMAIL,
        expires_in=timedelta(hours=1),
        return_url=RETURN_URL,
    )


async def start(provider: PaymentProvider) -> str:
    """Create an order and return its id."""
    return (await provider.create(wanted())).external_id


async def approved(provider: PaymentProvider, paypal: FakePayPal) -> str:
    order_id = await start(provider)
    paypal.approve(order_id)
    return order_id


async def paid(provider: PaymentProvider, paypal: FakePayPal) -> str:
    order_id = await start(provider)
    paypal.take_money(order_id)
    return order_id


async def read(provider: PaymentProvider, headers: dict[str, str], body: bytes) -> str | None:
    return await provider.read_webhook(RawWebhook(headers=headers, query={}, body=body))


def assert_only_at(paypal: FakePayPal, host: str) -> None:
    assert paypal.requests
    assert {(request.url.scheme, request.url.host) for request in paypal.requests} == {("https", host)}


# The order


@pytest.mark.parametrize(
    ("cents", "value"),
    [(55_000, "550.00"), (6_000, "60.00"), (6_005, "60.05"), (115, "1.15"), (1_000_000, "10000.00")],
)
async def test_an_order_is_for_the_amount_as_text(
    provider: PaymentProvider, paypal: FakePayPal, cents: int, value: str
) -> None:
    request = wanted(cents)

    created = await provider.create(request)

    [sent] = paypal.calls("create")
    body = json.loads(sent.content)
    assert body["intent"] == "CAPTURE"
    [unit] = body["purchase_units"]
    assert unit["amount"] == {"currency_code": "BRL", "value": value}
    assert unit["custom_id"] == request.key
    assert unit["description"] == request.description
    assert sent.headers["paypal-request-id"] == request.key
    answer = await provider.fetch(created.external_id)
    assert answer.amount == Money(cents)


async def test_the_payer_goes_to_a_page_in_portuguese_without_delivery(
    provider: PaymentProvider, paypal: FakePayPal
) -> None:
    created = await provider.create(wanted())

    assert provider.name == "paypal"
    assert created.external_id in paypal.orders
    assert created.checkout == RedirectCheckout(
        url=f"https://www.sandbox.paypal.com/checkoutnow?token={created.external_id}"
    )
    [sent] = paypal.calls("create")
    context = json.loads(sent.content)["payment_source"]["paypal"]["experience_context"]
    assert context["shipping_preference"] == "NO_SHIPPING"
    assert context["locale"] == "pt-BR"
    assert context["return_url"] == RETURN_URL
    assert context["cancel_url"] == RETURN_URL
    assert context["user_action"] == "PAY_NOW"


async def test_a_long_description_is_cut_to_what_paypal_takes(
    provider: PaymentProvider, paypal: FakePayPal
) -> None:
    await provider.create(dataclasses.replace(wanted(), description="a" * 200))

    [sent] = paypal.calls("create")
    assert json.loads(sent.content)["purchase_units"][0]["description"] == "a" * 127


async def test_the_payers_address_is_not_given_to_paypal(
    provider: PaymentProvider, paypal: FakePayPal
) -> None:
    order_id = await approved(provider, paypal)
    await provider.fetch(order_id)

    for request in paypal.requests:
        assert EMAIL not in f"{request.url} {request.headers} {request.content.decode()}"


async def test_the_same_key_gives_the_same_order(make: Make, paypal: FakePayPal) -> None:
    request = wanted()

    first = await make().create(request)
    again = await make().create(request)

    assert again == first
    assert len(paypal.orders) == 1


async def test_a_lost_answer_to_an_order_does_not_make_a_second(
    provider: PaymentProvider, paypal: FakePayPal
) -> None:
    request = wanted()
    paypal.fail("create", "timeout", times=1, after_effect=True)

    with pytest.raises(ProviderUnavailableError):
        await provider.create(request)
    created = await provider.create(request)

    assert list(paypal.orders) == [created.external_id]


# The token


async def test_one_token_serves_many_requests(provider: PaymentProvider, paypal: FakePayPal) -> None:
    order_id = await approved(provider, paypal)
    await provider.fetch(order_id)
    await provider.fetch(order_id)
    await provider.refund(order_id, key="refund-1")

    assert len(paypal.calls("token")) == 1
    used = {r.headers["authorization"] for r in paypal.requests if r not in paypal.calls("token")}
    assert used == {f"Bearer {paypal.issued_tokens[0]}"}


async def test_an_expired_token_is_taken_again(provider: PaymentProvider, paypal: FakePayPal) -> None:
    paypal.token_lifetime = 0
    order_id = await start(provider)
    before = len(paypal.issued_tokens)

    await provider.fetch(order_id)

    assert len(paypal.issued_tokens) > before
    [sent] = paypal.calls("order")
    assert sent.headers["authorization"] == f"Bearer {paypal.issued_tokens[-1]}"


async def test_a_refused_token_is_taken_again(provider: PaymentProvider, paypal: FakePayPal) -> None:
    order_id = await start(provider)
    paypal.revoke_tokens()

    answer = await provider.fetch(order_id)

    assert answer.status == "pending"
    assert len(paypal.issued_tokens) == 2


async def test_a_refused_token_does_not_stop_a_capture(provider: PaymentProvider, paypal: FakePayPal) -> None:
    order_id = await approved(provider, paypal)
    paypal.before("capture", paypal.revoke_tokens)

    answer = await provider.fetch(order_id)

    assert answer.status == "paid"
    assert len(paypal.captures) == 1


async def test_a_token_refused_again_and_again_is_given_up(
    provider: PaymentProvider, paypal: FakePayPal
) -> None:
    order_id = await start(provider)
    paypal.fail("order", 401)

    with pytest.raises(ProviderUnavailableError):
        await asyncio.wait_for(provider.fetch(order_id), timeout=5)

    assert len(paypal.calls("order")) <= 3


# fetch


@pytest.mark.parametrize("status", ["CREATED", "SAVED", "PAYER_ACTION_REQUIRED"])
async def test_an_order_without_consent_waits(
    provider: PaymentProvider, paypal: FakePayPal, status: str
) -> None:
    request = wanted()
    order_id = (await provider.create(request)).external_id
    paypal.orders[order_id].status = status

    answer = await provider.fetch(order_id)

    assert answer == ProviderPayment(order_id, request.key, request.amount, "pending")
    assert paypal.calls("capture") == []


async def test_consent_is_followed_by_one_capture(provider: PaymentProvider, paypal: FakePayPal) -> None:
    request = wanted()
    order_id = (await provider.create(request)).external_id
    paypal.approve(order_id)

    answer = await provider.fetch(order_id)

    assert answer == ProviderPayment(order_id, request.key, request.amount, "paid")
    assert len(paypal.calls("capture")) == 1
    assert len(paypal.captures) == 1
    assert paypal.calls("capture")[0].headers["paypal-request-id"]


async def test_a_captured_order_is_paid_and_not_captured_again(
    provider: PaymentProvider, paypal: FakePayPal
) -> None:
    order_id = await paid(provider, paypal)

    answer = await provider.fetch(order_id)

    assert answer.status == "paid"
    assert paypal.calls("capture") == []


@pytest.mark.parametrize(
    ("capture", "status"),
    [
        ("COMPLETED", "paid"),
        ("PENDING", "pending"),
        ("DECLINED", "failed"),
        ("FAILED", "failed"),
        ("REFUNDED", "refunded"),
        ("PARTIALLY_REFUNDED", "paid"),
    ],
)
async def test_a_capture_gives_the_status(
    provider: PaymentProvider, paypal: FakePayPal, capture: str, status: str
) -> None:
    order_id = await start(provider)
    paypal.take_money(order_id, capture)

    answer = await provider.fetch(order_id)

    assert answer.status == status
    assert paypal.calls("capture") == []


@pytest.mark.parametrize(("capture", "status"), [("PENDING", "pending"), ("DECLINED", "failed")])
async def test_a_capture_that_did_not_complete_is_not_paid(
    provider: PaymentProvider, paypal: FakePayPal, capture: str, status: str
) -> None:
    request = wanted()
    order_id = (await provider.create(request)).external_id
    paypal.approve(order_id)
    paypal.capture_status = capture

    answer = await provider.fetch(order_id)

    assert answer == ProviderPayment(order_id, request.key, request.amount, status)


async def test_a_voided_order_is_cancelled(provider: PaymentProvider, paypal: FakePayPal) -> None:
    order_id = await start(provider)
    paypal.void(order_id)

    assert (await provider.fetch(order_id)).status == "cancelled"
    assert paypal.calls("capture") == []


async def test_an_order_paypal_does_not_have(provider: PaymentProvider, paypal: FakePayPal) -> None:
    order_id = await start(provider)
    paypal.forget(order_id)

    with pytest.raises(NoSuchPaymentError):
        await provider.fetch(order_id)


@pytest.mark.parametrize("broken", ["token", "order"])
async def test_a_404_of_something_else_does_not_say_the_order_is_gone(
    make: Make, paypal: FakePayPal, broken: Operation
) -> None:
    """A payment is given up only when PayPal itself says that it has no such order."""
    order_id = await start(make())
    paypal.fail(broken, 404)

    with pytest.raises(ProviderUnavailableError):
        await make().fetch(order_id)


@pytest.mark.parametrize("issue", ["INSTRUMENT_DECLINED", "ORDER_NOT_APPROVED", "TRANSACTION_REFUSED"])
async def test_a_refused_capture_leaves_the_payment_waiting(
    provider: PaymentProvider, paypal: FakePayPal, issue: str
) -> None:
    request = wanted()
    order_id = (await provider.create(request)).external_id
    paypal.approve(order_id)
    paypal.capture_issue = issue

    answer = await provider.fetch(order_id)

    assert answer == ProviderPayment(order_id, request.key, request.amount, "pending")
    assert paypal.captures == []

    paypal.capture_issue = None  # the payer chose another card on PayPal's page
    assert (await provider.fetch(order_id)).status == "paid"
    assert len(paypal.captures) == 1


async def test_two_looks_at_once_take_the_money_once(provider: PaymentProvider, paypal: FakePayPal) -> None:
    order_id = await approved(provider, paypal)

    answers = await asyncio.gather(provider.fetch(order_id), provider.fetch(order_id))

    assert [answer.status for answer in answers] == ["paid", "paid"]
    assert len(paypal.captures) == 1


async def test_two_servers_at_once_take_the_money_once(make: Make, paypal: FakePayPal) -> None:
    order_id = await approved(make(), paypal)

    answers = await asyncio.gather(make().fetch(order_id), make().fetch(order_id))

    assert [answer.status for answer in answers] == ["paid", "paid"]
    assert len(paypal.captures) == 1


async def test_an_order_captured_meanwhile_is_paid(provider: PaymentProvider, paypal: FakePayPal) -> None:
    request = wanted()
    order_id = (await provider.create(request)).external_id
    paypal.approve(order_id)
    paypal.before("capture", lambda: paypal.take_money(order_id))

    answer = await provider.fetch(order_id)

    assert answer == ProviderPayment(order_id, request.key, request.amount, "paid")
    assert len(paypal.captures) == 1


@pytest.mark.parametrize("after_effect", [True, False])
async def test_a_lost_capture_takes_the_money_once(
    make: Make, paypal: FakePayPal, after_effect: bool
) -> None:
    provider = make()
    order_id = await approved(provider, paypal)
    paypal.fail("capture", "timeout", times=1, after_effect=after_effect)

    with pytest.raises(ProviderUnavailableError):
        await provider.fetch(order_id)
    answer = await make().fetch(order_id)

    assert answer.status == "paid"
    assert len(paypal.captures) == 1
    ids = {request.headers["paypal-request-id"] for request in paypal.calls("capture")}
    assert len(ids) == 1


async def test_each_order_is_captured_under_its_own_request_id(
    provider: PaymentProvider, paypal: FakePayPal
) -> None:
    for _ in range(2):
        await provider.fetch(await approved(provider, paypal))

    first, second = paypal.calls("capture")
    assert first.headers["paypal-request-id"] != second.headers["paypal-request-id"]
    assert len(paypal.captures) == 2


async def test_amount_currency_and_key_are_what_paypal_says(make: Make, paypal: FakePayPal) -> None:
    order_id = await start(make())
    paypal.orders[order_id].amount = {"currency_code": "USD", "value": "1.15"}
    paypal.orders[order_id].custom_id = "another-key"

    answer = await make().fetch(order_id)

    assert answer.key == "another-key"
    assert (answer.amount.cents, answer.amount.currency) == (115, "USD")


async def test_a_provider_that_created_the_order_does_not_remember_its_amount(
    provider: PaymentProvider, paypal: FakePayPal
) -> None:
    order_id = await approved(provider, paypal)
    paypal.orders[order_id].amount = {"currency_code": "BRL", "value": "1.00"}
    paypal.orders[order_id].custom_id = "another-key"

    answer = await provider.fetch(order_id)

    assert answer == ProviderPayment(order_id, "another-key", Money(100), "paid")


# Refunds


async def test_a_refund_gives_the_money_back_once(provider: PaymentProvider, paypal: FakePayPal) -> None:
    request = wanted()
    order_id = (await provider.create(request)).external_id
    paypal.take_money(order_id)

    first = await provider.refund(order_id, key="refund-1")
    again = await provider.refund(order_id, key="refund-1")

    assert first == again == ProviderPayment(order_id, request.key, request.amount, "refunded")
    assert len(paypal.refunds) == 1
    sent = paypal.calls("refund")[0]
    assert sent.headers["paypal-request-id"] == "refund-1"
    assert json.loads(sent.content) == {}
    assert paypal.captures[0] in sent.url.path


@pytest.mark.parametrize("after_effect", [True, False])
async def test_a_lost_refund_can_be_asked_again(make: Make, paypal: FakePayPal, after_effect: bool) -> None:
    provider = make()
    order_id = await paid(provider, paypal)
    paypal.fail("refund", "connect", times=1, after_effect=after_effect)

    with pytest.raises(ProviderUnavailableError):
        await provider.refund(order_id, key="refund-1")
    answer = await make().refund(order_id, key="refund-1")

    assert answer.status == "refunded"
    assert len(paypal.refunds) == 1


async def test_a_payment_refunded_in_the_dashboard(provider: PaymentProvider, paypal: FakePayPal) -> None:
    order_id = await paid(provider, paypal)
    paypal.give_money_back(order_id)

    answer = await provider.refund(order_id, key="refund-1")

    assert answer.status == "refunded"
    assert len(paypal.refunds) == 1


async def test_a_payment_refunded_meanwhile(provider: PaymentProvider, paypal: FakePayPal) -> None:
    order_id = await paid(provider, paypal)
    paypal.before("refund", lambda: paypal.give_money_back(order_id))

    answer = await provider.refund(order_id, key="refund-1")

    assert answer.status == "refunded"
    assert len(paypal.refunds) == 1


async def test_a_refund_on_its_way_is_not_called_refunded(
    provider: PaymentProvider, paypal: FakePayPal
) -> None:
    order_id = await paid(provider, paypal)
    paypal.refund_status = "PENDING"

    assert (await provider.refund(order_id, key="refund-1")).status == "paid"


@pytest.mark.xfail(strict=True, reason="P4")
@pytest.mark.parametrize("status", ["FAILED", "CANCELLED"])
async def test_a_refund_paypal_did_not_make_is_an_error(
    provider: PaymentProvider, paypal: FakePayPal, caplog: pytest.LogCaptureFixture, status: str
) -> None:
    order_id = await paid(provider, paypal)
    paypal.refund_status = status

    with pytest.raises(ProviderError):
        await provider.refund(order_id, key="refund-1")

    assert status in caplog.text


async def test_nothing_is_refunded_before_the_money_came(
    provider: PaymentProvider, paypal: FakePayPal
) -> None:
    order_id = await start(provider)

    with pytest.raises(ProviderError):
        await provider.refund(order_id, key="refund-1")

    assert paypal.calls("refund") == []


# Webhooks


async def test_a_notification_is_verified_byte_for_byte(
    provider: PaymentProvider, paypal: FakePayPal
) -> None:
    order_id = await approved(provider, paypal)
    headers, body = paypal.notification(paypal.order_approved_event(order_id))

    assert await read(provider, headers, body) == order_id

    [sent] = paypal.calls("verify")
    assert body in sent.content
    payload = json.loads(sent.content)
    assert payload["webhook_id"] == WEBHOOK_ID
    for name in SIGNATURE_HEADERS:
        assert payload[name.removeprefix("paypal-").replace("-", "_")] == headers[name]


async def test_a_notification_does_not_capture(provider: PaymentProvider, paypal: FakePayPal) -> None:
    order_id = await approved(provider, paypal)

    await read(provider, *paypal.notification(paypal.order_approved_event(order_id)))

    assert paypal.calls("capture") == []


@pytest.mark.parametrize("kind", ["COMPLETED", "PENDING", "DENIED"])
async def test_a_notification_about_a_capture_names_the_order(
    provider: PaymentProvider, paypal: FakePayPal, kind: str
) -> None:
    order_id = await paid(provider, paypal)

    event = paypal.capture_event(order_id, kind)

    assert await read(provider, *paypal.notification(event)) == order_id


async def test_a_notification_about_a_refund_names_the_order(
    provider: PaymentProvider, paypal: FakePayPal
) -> None:
    order_id = await paid(provider, paypal)
    paypal.give_money_back(order_id)

    event = paypal.refund_event(order_id)

    assert await read(provider, *paypal.notification(event)) == order_id
    [sent] = paypal.calls("show_capture")
    assert sent.url.path == f"/v2/payments/captures/{paypal.captures[0]}"


@pytest.mark.xfail(strict=True, reason="P4")
async def test_a_notification_about_a_capture_that_does_not_name_its_order(
    provider: PaymentProvider, paypal: FakePayPal
) -> None:
    order_id = await paid(provider, paypal)
    event = paypal.capture_event(order_id)
    del event["resource"]["supplementary_data"]

    assert await read(provider, *paypal.notification(event)) == order_id


@pytest.mark.xfail(strict=True, reason="P4")
async def test_without_a_webhook_id_every_notification_is_refused(paypal: FakePayPal) -> None:
    module = importlib.import_module("app.modules.payments.providers.paypal")
    provider = module.PayPalProvider(
        client_id=CLIENT_ID, secret=SECRET, webhook_id=None, transport=paypal.transport
    )
    order_id = await start(provider)

    with pytest.raises(BadSignatureError):
        await read(provider, *paypal.notification(paypal.order_approved_event(order_id)))

    assert paypal.calls("verify") == []


@pytest.mark.xfail(strict=True, reason="P4")
async def test_a_refused_signature_is_told_to_the_admin(
    provider: PaymentProvider, paypal: FakePayPal, caplog: pytest.LogCaptureFixture
) -> None:
    """A wrong PAYPAL_WEBHOOK_ID refuses every notification, and nothing on the site shows it."""
    headers, body = paypal.notification(paypal.order_approved_event(await start(provider)))

    with pytest.raises(BadSignatureError):
        await read(provider, headers, body + b" ")

    assert "PAYPAL_WEBHOOK_ID" in caplog.text


async def test_a_changed_body_is_a_forgery(provider: PaymentProvider, paypal: FakePayPal) -> None:
    order_id = await start(provider)
    headers, body = paypal.notification(paypal.order_approved_event(order_id))

    with pytest.raises(BadSignatureError):
        await read(provider, headers, body.replace(order_id.encode(), b"2V043006HG9999999"))


@pytest.mark.parametrize("missing", SIGNATURE_HEADERS)
async def test_a_notification_without_a_header_is_a_forgery(
    provider: PaymentProvider, paypal: FakePayPal, missing: str
) -> None:
    order_id = await start(provider)
    headers, body = paypal.notification(paypal.order_approved_event(order_id))
    del headers[missing]

    with pytest.raises(BadSignatureError):
        await read(provider, headers, body)


@pytest.mark.parametrize(
    "body", [b"", b"not json", b"\xff\xfe", b'{}, "webhook_id": "ANOTHER"', b'{"id": "WH-1"']
)
async def test_a_body_that_is_not_json_is_not_sent_for_verification(
    provider: PaymentProvider, paypal: FakePayPal, body: bytes
) -> None:
    headers, _ = paypal.notification({"event_type": "CHECKOUT.ORDER.APPROVED"})

    with pytest.raises(BadSignatureError):
        await read(provider, headers, body)

    assert paypal.calls("verify") == []


@pytest.mark.parametrize("event_type", ["BILLING.SUBSCRIPTION.CREATED", "PAYMENT.PAYOUTSBATCH.SUCCESS"])
async def test_an_event_about_something_else(
    provider: PaymentProvider, paypal: FakePayPal, event_type: str
) -> None:
    event = {"id": "WH-1", "event_type": event_type, "resource": {"id": "I-BW452GLLEP1G"}}

    assert await read(provider, *paypal.notification(event)) is None


@pytest.mark.parametrize("fault", FAULTS)
async def test_a_notification_paypal_cannot_verify_now(
    provider: PaymentProvider, paypal: FakePayPal, fault: Fault
) -> None:
    order_id = await start(provider)
    headers, body = paypal.notification(paypal.order_approved_event(order_id))
    paypal.fail("verify", fault)

    with pytest.raises(ProviderUnavailableError):
        await read(provider, headers, body)


async def test_a_refund_notification_without_an_answer_about_the_capture(
    provider: PaymentProvider, paypal: FakePayPal
) -> None:
    order_id = await paid(provider, paypal)
    headers, body = paypal.notification(paypal.refund_event(order_id))
    paypal.fail("show_capture", 503)

    with pytest.raises(ProviderUnavailableError):
        await read(provider, headers, body)


# Where the requests go


@pytest.mark.parametrize(("sandbox", "host"), [(True, SANDBOX_HOST), (False, LIVE_HOST)])
async def test_requests_go_only_to_paypal_whatever_the_links_say(
    make: Make, sandbox: bool, host: str
) -> None:
    server = FakePayPal(host=host, links_host="evil.example.com")
    provider = make(server, sandbox=sandbox)
    order_id = await approved(provider, server)
    await provider.fetch(order_id)
    refund = server.notification(server.refund_event(order_id))
    approval = server.notification(server.order_approved_event(order_id))

    assert await read(provider, *refund) == order_id
    assert await read(provider, *approval) == order_id
    await provider.refund(order_id, key="refund-1")

    assert_only_at(server, host)


@pytest.mark.parametrize("bad", BAD_IDS)
async def test_a_strange_order_id_is_not_put_into_an_address(
    provider: PaymentProvider, paypal: FakePayPal, bad: str
) -> None:
    with pytest.raises(NoSuchPaymentError):
        await provider.fetch(bad)
    with pytest.raises(ProviderError):
        await provider.refund(bad, key="refund-1")

    assert [r for r in paypal.requests if r not in paypal.calls("token")] == []


@pytest.mark.parametrize("bad", BAD_IDS)
@pytest.mark.parametrize("kind", ["order", "capture", "refund"])
async def test_a_strange_id_in_a_notification_is_not_followed(
    provider: PaymentProvider, paypal: FakePayPal, kind: str, bad: str
) -> None:
    resources: dict[str, tuple[str, dict[str, Any]]] = {
        "order": ("CHECKOUT.ORDER.APPROVED", {"id": bad}),
        "capture": (
            "PAYMENT.CAPTURE.COMPLETED",
            {"id": "3C000000000000001", "supplementary_data": {"related_ids": {"order_id": bad}}},
        ),
        "refund": (
            "PAYMENT.CAPTURE.REFUNDED",
            {
                "id": "1JU08902781691411",
                "links": [{"href": f"https://{SANDBOX_HOST}/v2/payments/captures/{bad}", "rel": "up"}],
            },
        ),
    }
    event_type, resource = resources[kind]
    event = {"id": "WH-1", "event_type": event_type, "resource": resource}

    assert await read(provider, *paypal.notification(event)) is None

    assert len(paypal.requests) == len(paypal.calls("token")) + len(paypal.calls("verify"))


# Failures and secrets


def operations(provider: PaymentProvider, order_id: str) -> dict[str, Callable[[], Awaitable[object]]]:
    return {
        "create": lambda: provider.create(wanted()),
        "fetch": lambda: provider.fetch(order_id),
        "refund": lambda: provider.refund(order_id, key="refund-1"),
    }


@pytest.mark.parametrize("fault", FAULTS)
@pytest.mark.parametrize(
    ("operation", "broken"),
    [
        ("create", "token"),
        ("create", "create"),
        ("fetch", "token"),
        ("fetch", "order"),
        ("fetch", "capture"),
        ("refund", "order"),
        ("refund", "refund"),
    ],
)
async def test_a_paypal_that_does_not_answer(
    make: Make, paypal: FakePayPal, operation: str, broken: Operation, fault: Fault
) -> None:
    order_id = await start(make())
    if operation == "fetch":
        paypal.approve(order_id)
    if operation == "refund":
        paypal.take_money(order_id)
    paypal.fail(broken, fault)

    with pytest.raises(ProviderUnavailableError):
        await operations(make(), order_id)[operation]()


@pytest.mark.parametrize("fault", [500, 429, "connect", "not_json"])
async def test_no_secret_reaches_the_log_or_an_error(
    make: Make, paypal: FakePayPal, caplog: pytest.LogCaptureFixture, fault: Fault
) -> None:
    caplog.set_level(logging.DEBUG)
    errors: list[ProviderError] = []
    order_id = await approved(make(), paypal)
    await make().fetch(order_id)
    headers, body = paypal.notification(paypal.order_approved_event(order_id))

    for broken in ("token", None):
        server_calls = operations(make(), order_id)
        server_calls["webhook"] = lambda: read(make(), headers, body)
        paypal.fail(broken, fault)
        for call in server_calls.values():
            with pytest.raises(ProviderUnavailableError) as caught:
                await call()
            errors.append(caught.value)

    basic = base64.b64encode(f"{CLIENT_ID}:{SECRET}".encode()).decode()
    told = caplog.text + "".join(f"{error!r}{''.join(traceback.format_exception(error))}" for error in errors)
    assert paypal.issued_tokens
    for secret in (CLIENT_ID, SECRET, WEBHOOK_ID, basic, EMAIL, *paypal.issued_tokens):
        assert secret not in told
