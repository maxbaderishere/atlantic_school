"""FastAPI dependencies of the payments module."""

from collections.abc import Mapping
from typing import Annotated

from fastapi import Depends, Request

from app.modules.payments.providers.base import PaymentMethod, PaymentProvider

type PaymentProviders = Mapping[PaymentMethod, PaymentProvider]
"""Who takes the money for each method on offer, in the order the page shows them."""


def get_payment_providers(request: Request) -> PaymentProviders:
    """Return the providers chosen at application startup; empty while the school takes no payments."""
    return getattr(request.app.state, "payment_providers", {})


PaymentProvidersDep = Annotated[PaymentProviders, Depends(get_payment_providers)]
