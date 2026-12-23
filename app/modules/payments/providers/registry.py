"""Which providers are on: chosen once, when the server starts."""

import logging

from pydantic import SecretStr

from app.core.config import PaymentSettings
from app.modules.payments.providers.base import PaymentMethod, PaymentProvider, PaymentProviders
from app.modules.payments.providers.fake import FakeProvider
from app.modules.payments.providers.mercadopago import MercadoPagoProvider
from app.modules.payments.providers.paypal import PayPalProvider

logger = logging.getLogger(__name__)


def create_providers(settings: PaymentSettings, *, https: bool) -> PaymentProviders:
    """Return who takes the money for each method on offer; empty when the school takes no payments.

    Args:
        settings: The settings of payments.
        https: The site is served over HTTPS, so real people use it.

    Raises:
        ValueError: The fake provider is on at a real site, where it would give lessons for free, or
            a provider has only some of its settings.
    """
    if settings.payments_fake:
        if https:
            raise ValueError("PAYMENTS_FAKE gives lessons for free: turn it off where COOKIE_SECURE is true")
        fake = FakeProvider()
        return {"pix": fake, "card": fake, "paypal": fake}
    providers: dict[PaymentMethod, PaymentProvider] = {}
    if mercadopago := _create_mercadopago(settings):
        providers |= {"pix": mercadopago, "card": mercadopago}
    if paypal := _create_paypal(settings, https=https):
        providers["paypal"] = paypal
    if providers and https and "//localhost" in settings.site_url:
        logger.warning("SITE_URL is %s: payers come back from the provider's page to it", settings.site_url)
    return providers


def _create_mercadopago(settings: PaymentSettings) -> MercadoPagoProvider | None:
    """Return Mercado Pago, or None when nothing of it is set up."""
    token, secret = settings.mercadopago_access_token, settings.mercadopago_webhook_secret
    if token is None:
        if secret is not None:
            raise ValueError("Mercado Pago is set up only in part: set MERCADOPAGO_ACCESS_TOKEN too")
        return None
    if secret is None:
        logger.warning(
            "Notifications of Mercado Pago are refused without MERCADOPAGO_WEBHOOK_SECRET: payments "
            "that wait are polled, a late refund or a dispute stays unknown"
        )
    return MercadoPagoProvider(access_token=token.get_secret_value(), webhook_secret=_value(secret))


def _create_paypal(settings: PaymentSettings, *, https: bool) -> PayPalProvider | None:
    """Return PayPal, or None when nothing of it is set up."""
    client_id, secret = settings.paypal_client_id, settings.paypal_secret
    webhook_id = settings.paypal_webhook_id
    if client_id is None and secret is None and webhook_id is None:
        return None
    needed = {"PAYPAL_CLIENT_ID": client_id, "PAYPAL_SECRET": secret}
    if not settings.paypal_sandbox:
        needed["PAYPAL_WEBHOOK_ID"] = webhook_id
    missing = ", ".join(name for name, value in needed.items() if value is None)
    if client_id is None or secret is None or missing:
        raise ValueError(f"PayPal is set up only in part: set {missing} too, or remove the rest")
    if webhook_id is None:
        logger.warning("PayPal sends no notifications without PAYPAL_WEBHOOK_ID: payments are only polled")
    if https and settings.paypal_sandbox:
        logger.warning(
            "PayPal works in its sandbox, where money is not real: anyone can get lessons for free. "
            "Set PAYPAL_SANDBOX=false before real people buy"
        )
    return PayPalProvider(
        client_id=client_id.get_secret_value(),
        secret=secret.get_secret_value(),
        webhook_id=_value(webhook_id),
        sandbox=settings.paypal_sandbox,
    )


def _value(secret: SecretStr | None) -> str | None:
    return None if secret is None else secret.get_secret_value()
