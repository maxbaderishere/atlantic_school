"""FastAPI dependencies of the payments module."""

from typing import Annotated

from fastapi import Depends, Request

from app.modules.payments.providers.base import PaymentProvider


def get_payment_provider(request: Request) -> PaymentProvider | None:
    """Return the provider chosen at application startup; None while the school takes no payments."""
    return getattr(request.app.state, "payment_provider", None)


PaymentProviderDep = Annotated[PaymentProvider | None, Depends(get_payment_provider)]
