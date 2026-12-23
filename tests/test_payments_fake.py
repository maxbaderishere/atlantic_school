"""Which providers are on, and what a developer sees with the one that takes no money."""

import logging
import uuid
from datetime import timedelta
from typing import Any

import pytest

from app.core.config import PaymentSettings
from app.modules.payments.providers import fake
from app.modules.payments.providers.base import (
    BadSignatureError,
    Money,
    PaymentMethod,
    PaymentRequest,
    PixCheckout,
    RawWebhook,
    RedirectCheckout,
)
from app.modules.payments.providers.registry import create_providers

PAYPAL = {
    "paypal_client_id": "id-of-ours",
    "paypal_secret": "key-of-ours",
    "paypal_webhook_id": "hook-of-ours",
}

MERCADOPAGO = {"mercadopago_access_token": "token-of-ours", "mercadopago_webhook_secret": "mark-of-ours"}


@pytest.fixture(autouse=True)
def _no_settings_of_the_developer(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in ("PAYMENTS_FAKE", *(name.upper() for name in PAYPAL | MERCADOPAGO), "PAYPAL_SANDBOX"):
        monkeypatch.delenv(name, raising=False)


def settings(**values: Any) -> PaymentSettings:
    """Return the settings without what the developer has in .env."""
    return PaymentSettings(_env_file=None, **values)


def request(method: PaymentMethod = "pix") -> PaymentRequest:
    return PaymentRequest(
        key=str(uuid.uuid4()),
        method=method,
        amount=Money(55_000),
        description="Ten lessons",
        payer_email=None,
        expires_in=timedelta(hours=1),
        return_url="http://school.test/next/account",
    )


def test_a_school_without_settings_takes_no_payments() -> None:
    assert create_providers(settings(), https=True) == {}


def test_the_fake_provider_offers_every_method() -> None:
    offered = create_providers(settings(payments_fake=True, **PAYPAL), https=False)

    assert list(offered) == ["pix", "card", "paypal"]


def test_a_real_site_does_not_start_with_the_fake_provider() -> None:
    with pytest.raises(ValueError, match="PAYMENTS_FAKE"):
        create_providers(settings(payments_fake=True), https=True)


def test_paypal_is_offered_when_all_its_settings_are_there() -> None:
    offered = create_providers(settings(**PAYPAL), https=True)

    assert {method: provider.name for method, provider in offered.items()} == {"paypal": "paypal"}


@pytest.mark.xfail(strict=True, reason="D1")
def test_every_method_has_its_real_provider() -> None:
    offered = create_providers(settings(**PAYPAL, **MERCADOPAGO), https=True)

    assert [(method, provider.name) for method, provider in offered.items()] == [
        ("pix", "mercadopago"),
        ("card", "mercadopago"),
        ("paypal", "paypal"),
    ]
    assert offered["pix"] is offered["card"]


@pytest.mark.xfail(strict=True, reason="D1")
def test_mercado_pago_works_without_a_webhook(caplog: pytest.LogCaptureFixture) -> None:
    token = {"mercadopago_access_token": "token-of-ours"}

    assert list(create_providers(settings(**token), https=False)) == ["pix", "card"]

    assert "MERCADOPAGO_WEBHOOK_SECRET" in caplog.text


@pytest.mark.xfail(strict=True, reason="D1")
def test_a_school_with_only_the_secret_of_mercado_pago_does_not_start() -> None:
    with pytest.raises(ValueError, match="MERCADOPAGO_ACCESS_TOKEN") as caught:
        create_providers(settings(mercadopago_webhook_secret="mark-of-ours"), https=True)

    assert "mark-of-ours" not in str(caught.value)


def test_the_sandbox_works_without_a_webhook(caplog: pytest.LogCaptureFixture) -> None:
    """A developer's site has no public address for notifications: the regular check is enough."""
    keys = {name: value for name, value in PAYPAL.items() if name != "paypal_webhook_id"}

    assert list(create_providers(settings(**keys), https=False)) == ["paypal"]

    assert "PAYPAL_WEBHOOK_ID" in caplog.text


@pytest.mark.parametrize("missing", PAYPAL)
def test_a_school_with_half_of_paypal_does_not_start(missing: str) -> None:
    half = {name: value for name, value in PAYPAL.items() if name != missing}

    with pytest.raises(ValueError, match=missing.upper()) as caught:
        create_providers(settings(**half, paypal_sandbox=False), https=True)

    assert not any(value in str(caught.value) for value in half.values())


@pytest.mark.parametrize(
    ("values", "https", "warned"),
    [({}, True, True), ({"paypal_sandbox": False}, True, False), ({}, False, False)],
)
def test_a_real_site_with_the_sandbox_is_told_so(
    caplog: pytest.LogCaptureFixture, values: dict[str, Any], https: bool, warned: bool
) -> None:
    """Money of the sandbox is not real: anybody could buy lessons with it."""
    caplog.set_level(logging.WARNING)

    assert create_providers(settings(**PAYPAL, **values), https=https)

    assert ("PAYPAL_SANDBOX" in caplog.text) == warned


def test_a_real_site_that_sends_payers_to_localhost_is_told_so(caplog: pytest.LogCaptureFixture) -> None:
    assert create_providers(settings(**PAYPAL, paypal_sandbox=False), https=True)

    assert "SITE_URL" in caplog.text


@pytest.mark.parametrize(("method", "kind"), [("pix", PixCheckout), ("card", RedirectCheckout)])
async def test_a_payment_waits_and_is_then_paid(
    monkeypatch: pytest.MonkeyPatch, method: PaymentMethod, kind: type
) -> None:
    provider = fake.FakeProvider()
    wanted = request(method)

    created = await provider.create(wanted)
    again = await provider.create(wanted)

    assert again == created
    assert isinstance(created.checkout, kind)
    waiting = await provider.fetch(created.external_id)
    assert (waiting.key, waiting.amount, waiting.status) == (wanted.key, wanted.amount, "pending")
    monkeypatch.setattr(fake, "PAID_AFTER", timedelta(0))
    assert (await provider.fetch(created.external_id)).status == "paid"


async def test_a_payment_survives_a_restart_and_can_be_refunded() -> None:
    wanted = request()
    external_id = (await fake.FakeProvider().create(wanted)).external_id
    restarted = fake.FakeProvider()

    assert (await restarted.fetch(external_id)).status == "paid"
    assert (await restarted.refund(external_id, key="refund")).status == "refunded"
    assert (await restarted.fetch(external_id)).status == "refunded"


async def test_a_notification_to_the_fake_provider_is_a_forgery() -> None:
    with pytest.raises(BadSignatureError):
        await fake.FakeProvider().read_webhook(RawWebhook(headers={}, query={}, body=b"{}"))
