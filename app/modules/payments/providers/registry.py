"""Which providers are on: chosen once, when the server starts."""

from app.core.config import PaymentSettings
from app.modules.payments.providers.base import PaymentProviders
from app.modules.payments.providers.fake import FakeProvider


def create_providers(settings: PaymentSettings, *, https: bool) -> PaymentProviders:
    """Return who takes the money for each method on offer; empty when the school takes no payments.

    Args:
        settings: The settings of payments.
        https: The site is served over HTTPS, so real people use it.

    Raises:
        ValueError: The fake provider is on at a real site, where it would give lessons for free.
    """
    if not settings.payments_fake:
        return {}
    if https:
        raise ValueError("PAYMENTS_FAKE gives lessons for free: turn it off where COOKIE_SECURE is true")
    fake = FakeProvider()
    return {"pix": fake, "card": fake, "paypal": fake}
