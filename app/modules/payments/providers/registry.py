"""Which providers are on: chosen once, when the server starts."""

import logging

from app.core.config import PaymentSettings
from app.modules.payments.providers.base import PaymentProviders
from app.modules.payments.providers.fake import FakeProvider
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
    paypal = _create_paypal(settings, https=https)
    return {} if paypal is None else {"paypal": paypal}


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
    if https and "//localhost" in settings.site_url:
        logger.warning("SITE_URL is %s: payers come back from PayPal to it", settings.site_url)
    if https and settings.paypal_sandbox:
        logger.warning(
            "PayPal works in its sandbox, where money is not real: anyone can get lessons for free. "
            "Set PAYPAL_SANDBOX=false before real people buy"
        )
    return PayPalProvider(
        client_id=client_id.get_secret_value(),
        secret=secret.get_secret_value(),
        webhook_id=webhook_id and webhook_id.get_secret_value(),
        sandbox=settings.paypal_sandbox,
    )
