"""The Mercado Pago provider: Pix, the page for cards, refunds and webhooks, against a fake server."""

import dataclasses
import importlib
import json
import logging
import traceback
import uuid
from collections.abc import Awaitable, Callable
from datetime import UTC, datetime, timedelta

import pytest

from app.modules.payments.providers.base import (
    BadSignatureError,
    Money,
    NoSuchPaymentError,
    PaymentMethod,
    PaymentProvider,
    PaymentRequest,
    PixCheckout,
    ProviderError,
    ProviderPayment,
    ProviderUnavailableError,
    RawWebhook,
    RedirectCheckout,
)
from tests.fake_mercadopago import TOKEN, WEBHOOK_SECRET, FakeMercadoPago, Fault, Operation, sign

EMAIL = "parent.of.bob@example.com"
RETURN_URL = "https://school.test/next/account?payment=1"


@pytest.fixture
def server() -> FakeMercadoPago:
    return FakeMercadoPago()


@pytest.fixture
def provider(server: FakeMercadoPago) -> PaymentProvider:
    return make(server)


def make(server: FakeMercadoPago, secret: str | None = WEBHOOK_SECRET) -> PaymentProvider:
    module = importlib.import_module("app.modules.payments.providers.mercadopago")
    return module.MercadoPagoProvider(access_token=TOKEN, webhook_secret=secret, transport=server.transport)


def wanted(method: PaymentMethod = "pix", cents: int = 55_000) -> PaymentRequest:
    return PaymentRequest(
        key=str(uuid.uuid4()),
        method=method,
        amount=Money(cents),
        description="Atlantic School: 10 aulas em grupo",
        payer_email=EMAIL,
        expires_in=timedelta(hours=1),
        return_url=RETURN_URL,
    )


async def start(provider: PaymentProvider, method: PaymentMethod = "pix") -> str:
    return (await provider.create(wanted(method))).external_id


async def read(provider: PaymentProvider, headers: dict[str, str], query: dict[str, str]) -> str | None:
    return await provider.read_webhook(RawWebhook(headers=headers, query=query, body=b"{}"))


# Paying


@pytest.mark.parametrize(("cents", "value"), [(55_000, "550.00"), (6_005, "60.05"), (115, "1.15")])
async def test_pix_gives_a_code_to_pay(
    provider: PaymentProvider, server: FakeMercadoPago, cents: int, value: str
) -> None:
    request = wanted(cents=cents)

    created = await provider.create(request)

    assert provider.name == "mercadopago"
    assert isinstance(created.checkout, PixCheckout)
    assert created.checkout.copy_paste.startswith("00020126")
    assert created.checkout.expires_at == datetime(2026, 12, 23, 13, tzinfo=UTC)
    [sent] = server.sent("create")
    assert sent.headers["x-idempotency-key"] == request.key
    body = json.loads(sent.content)
    assert (body["type"], body["processing_mode"]) == ("online", "automatic")
    assert body["external_reference"] == request.key
    assert body["total_amount"] == value
    assert body["payer"] == {"email": EMAIL}
    assert body["transactions"]["payments"] == [
        {
            "amount": value,
            "payment_method": {"id": "pix", "type": "bank_transfer"},
            "expiration_time": "PT60M",
        }
    ]
    answer = await provider.fetch(created.external_id)
    assert answer == ProviderPayment(created.external_id, request.key, Money(cents), "pending")


async def test_a_card_is_paid_on_the_providers_page(
    provider: PaymentProvider, server: FakeMercadoPago
) -> None:
    request = wanted("card")

    created = await provider.create(request)

    assert created.checkout == RedirectCheckout(
        url=f"https://www.mercadopago.com.br/checkout/v1/redirect?order_id={created.external_id}"
    )
    [sent] = server.sent("create")
    body = json.loads(sent.content)
    assert (body["type"], body["processing_mode"]) == ("online", "manual")
    assert (body["total_amount"], body["expiration_time"]) == ("550.00", "PT60M")
    assert body["payer"] == {"email": EMAIL}
    assert body["items"] == [{"title": request.description, "quantity": 1, "unit_price": "550.00"}]
    assert body["config"]["online"] == {
        "success_url": RETURN_URL,
        "failure_url": RETURN_URL,
        "pending_url": RETURN_URL,
        "auto_return": "approved",
    }
    assert body["config"]["payment_method"] == {"not_allowed_types": ["ticket"]}


async def test_the_payer_is_not_sent_back_by_itself_to_a_site_without_https(
    provider: PaymentProvider, server: FakeMercadoPago
) -> None:
    await provider.create(dataclasses.replace(wanted("card"), return_url="http://localhost:8080/next"))

    [sent] = server.sent("create")
    assert "auto_return" not in json.loads(sent.content)["config"]["online"]


@pytest.mark.parametrize("method", ["pix", "card"])
async def test_a_lost_answer_does_not_make_a_second_order(
    provider: PaymentProvider, server: FakeMercadoPago, method: PaymentMethod
) -> None:
    request = wanted(method)
    server.fail_once("create", "timeout", after_effect=True)

    with pytest.raises(ProviderUnavailableError):
        await provider.create(request)
    created = await provider.create(request)

    assert list(server.orders) == [created.external_id]


# fetch


@pytest.mark.parametrize(
    ("order", "detail", "status"),
    [
        ("created", "created", "pending"),
        ("action_required", "waiting_transfer", "pending"),
        ("action_required", "waiting_payment", "pending"),
        ("processing", "in_process", "pending"),
        ("in_review", "in_review", "pending"),
        ("processed", "accredited", "paid"),
        ("processed", "partially_refunded", "paid"),
        ("failed", "rejected_by_issuer", "failed"),
        ("failed", "expired", "expired"),
        ("canceled", "canceled", "cancelled"),
        ("canceled", "expired", "expired"),
        ("expired", "expired", "expired"),
        ("refunded", "refunded", "refunded"),
        ("charged_back", "in_process", "charged_back"),
        ("charged_back", "settled", "charged_back"),
        ("charged_back", "reimbursed", "paid"),
    ],
)
async def test_an_order_gives_the_status(
    provider: PaymentProvider, server: FakeMercadoPago, order: str, detail: str, status: str
) -> None:
    order_id = await start(provider)
    server.become(order_id, order, detail)

    assert (await provider.fetch(order_id)).status == status


async def test_a_status_nobody_has_heard_of_is_not_guessed(
    provider: PaymentProvider, server: FakeMercadoPago, caplog: pytest.LogCaptureFixture
) -> None:
    order_id = await start(provider)
    server.become(order_id, "teleported")

    with pytest.raises(ProviderUnavailableError):
        await provider.fetch(order_id)

    assert "status" in caplog.text


async def test_amount_currency_and_key_are_what_the_provider_says(
    provider: PaymentProvider, server: FakeMercadoPago
) -> None:
    order_id = await start(provider)
    server.orders[order_id] |= {"total_amount": "1.15", "external_reference": "other", "currency": "USD"}

    answer = await provider.fetch(order_id)

    assert (answer.key, answer.amount.cents, answer.amount.currency) == ("other", 115, "USD")


async def test_an_order_the_provider_does_not_have(
    provider: PaymentProvider, server: FakeMercadoPago
) -> None:
    order_id = await start(provider)
    del server.orders[order_id]

    with pytest.raises(NoSuchPaymentError):
        await provider.fetch(order_id)


async def test_a_404_of_something_else_does_not_say_the_order_is_gone(
    provider: PaymentProvider, server: FakeMercadoPago
) -> None:
    order_id = await start(provider)
    server.fail_once("order", 404)

    with pytest.raises(ProviderUnavailableError):
        await provider.fetch(order_id)


@pytest.mark.parametrize("bad", ["", "..", "ORD1/refund", "ORD1?x=1", "ord1", "%2E%2E"])
async def test_a_strange_id_is_not_put_into_an_address(
    provider: PaymentProvider, server: FakeMercadoPago, bad: str
) -> None:
    with pytest.raises(NoSuchPaymentError):
        await provider.fetch(bad)
    with pytest.raises(NoSuchPaymentError):
        await provider.refund(bad, key="refund-1")

    assert server.requests == []


# Refunds


async def test_a_refund_gives_the_money_back_once(provider: PaymentProvider, server: FakeMercadoPago) -> None:
    order_id = await start(provider)
    server.become(order_id, "processed", "accredited")

    first = await provider.refund(order_id, key="refund-1")
    again = await provider.refund(order_id, key="refund-1")

    assert first == again
    assert first.status == "refunded"
    assert server.refunds == [order_id]
    sent = server.sent("refund")[0]
    assert sent.headers["x-idempotency-key"] == "refund-1"
    assert sent.content == b""


@pytest.mark.parametrize("after_effect", [True, False])
async def test_a_lost_refund_can_be_asked_again(
    provider: PaymentProvider, server: FakeMercadoPago, after_effect: bool
) -> None:
    order_id = await start(provider)
    server.become(order_id, "processed", "accredited")
    server.fail_once("refund", "connect", after_effect=after_effect)

    with pytest.raises(ProviderUnavailableError):
        await provider.refund(order_id, key="refund-1")

    assert (await provider.refund(order_id, key="refund-1")).status == "refunded"
    assert server.refunds == [order_id]


async def test_a_refund_made_in_the_panel(provider: PaymentProvider, server: FakeMercadoPago) -> None:
    order_id = await start(provider)
    server.become(order_id, "refunded")

    assert (await provider.refund(order_id, key="refund-1")).status == "refunded"
    assert server.refunds == []


async def test_a_refund_on_its_way_is_not_called_refunded(
    provider: PaymentProvider, server: FakeMercadoPago
) -> None:
    order_id = await start(provider)
    server.become(order_id, "processed", "accredited")
    server.refund_error = "order_refund_already_in_process"

    assert (await provider.refund(order_id, key="refund-1")).status == "paid"


async def test_a_refused_refund_is_an_error_with_a_reason(
    provider: PaymentProvider, server: FakeMercadoPago, caplog: pytest.LogCaptureFixture
) -> None:
    order_id = await start(provider)
    server.become(order_id, "processed", "accredited")
    server.refund_error = "cannot_refund_order"

    with pytest.raises(ProviderError):
        await provider.refund(order_id, key="refund-1")

    assert "cannot_refund_order" in caplog.text


@pytest.mark.xfail(strict=True, reason="audit D")
async def test_money_the_bank_took_back_is_not_refunded_again(
    provider: PaymentProvider, server: FakeMercadoPago
) -> None:
    """The admin sees the payment as it is now instead of "the provider did not answer"."""
    order_id = await start(provider)
    server.become(order_id, "charged_back", "settled")

    assert (await provider.refund(order_id, key="refund-1")).status == "charged_back"

    assert server.sent("refund") == []


# Webhooks


async def test_a_signed_notification_names_the_order(
    provider: PaymentProvider, server: FakeMercadoPago
) -> None:
    order_id = await start(provider)
    before = len(server.requests)

    assert await read(provider, *server.notification(order_id)) == order_id

    assert len(server.requests) == before


async def test_the_id_may_be_signed_in_lower_case(provider: PaymentProvider, server: FakeMercadoPago) -> None:
    """The library of Mercado Pago signs the id as it is, older documents tell to lower it."""
    order_id = await start(provider)
    headers, query = server.notification(order_id)
    headers["x-signature"] = f"ts=1,v1={sign(order_id.lower(), headers['x-request-id'], '1')}"

    assert await read(provider, headers, query) == order_id


@pytest.mark.xfail(strict=True, reason="audit D")
async def test_the_id_in_the_address_may_be_in_lower_case(
    provider: PaymentProvider, server: FakeMercadoPago
) -> None:
    order_id = await start(provider)

    assert await read(provider, *server.notification(order_id.lower())) == order_id


async def test_a_notification_about_something_else(
    provider: PaymentProvider, server: FakeMercadoPago
) -> None:
    assert await read(provider, *server.notification("123456", topic="payment")) is None
    assert await read(provider, *server.notification("../x")) is None


@pytest.mark.parametrize("spoil", ["other id", "no signature", "empty", "not hex", "no ts", "no request id"])
async def test_a_forged_notification_is_refused(
    provider: PaymentProvider, server: FakeMercadoPago, spoil: str
) -> None:
    headers, query = server.notification(await start(provider))
    if spoil == "other id":
        query["data.id"] = "ORD01JQ4S4KY8HWQ6NA5PXB9999"
    elif spoil == "no request id":
        del headers["x-request-id"]
    elif spoil == "no signature":
        del headers["x-signature"]
    else:
        headers["x-signature"] = {"empty": "", "not hex": "ts=1,v1=é", "no ts": "v1=ab"}[spoil]

    with pytest.raises(BadSignatureError):
        await read(provider, headers, query)


async def test_without_the_secret_every_notification_is_refused(server: FakeMercadoPago) -> None:
    provider = make(server, secret=None)
    order_id = await start(provider)
    headers, query = server.notification(order_id)
    headers["x-signature"] = f"ts=1,v1={sign(order_id, headers['x-request-id'], '1', secret='')}"

    with pytest.raises(BadSignatureError):
        await read(provider, headers, query)


# Failures and secrets


@pytest.mark.parametrize("fault", [500, 503, 429, 401, "connect", "timeout", "not_json"])
@pytest.mark.parametrize("operation", ["create", "order", "refund"])
async def test_a_provider_that_does_not_answer(
    provider: PaymentProvider,
    server: FakeMercadoPago,
    caplog: pytest.LogCaptureFixture,
    operation: Operation,
    fault: Fault,
) -> None:
    caplog.set_level(logging.DEBUG)
    order_id = await start(provider)
    server.become(order_id, "processed", "accredited")
    server.fail_once(operation, fault)
    calls: dict[Operation, Callable[[], Awaitable[object]]] = {
        "create": lambda: provider.create(wanted()),
        "order": lambda: provider.fetch(order_id),
        "refund": lambda: provider.refund(order_id, key="refund-1"),
    }

    with pytest.raises(ProviderUnavailableError) as caught:
        await calls[operation]()

    told = caplog.text + "".join(traceback.format_exception(caught.value))
    for secret in (TOKEN, WEBHOOK_SECRET, EMAIL):
        assert secret not in told
