"""FastAPI dependencies of the payments module."""

from typing import Annotated

from fastapi import Depends, Request

from app.core.config import DEFAULT_SITE_URL
from app.core.dependencies import DbDep
from app.core.exceptions import WrongRoleError
from app.modules.auth.dependencies import ActorDep
from app.modules.payments.providers.base import PaymentProviders
from app.modules.payments.service import PackageService, PaymentService
from app.modules.users.roles import Actor


def get_payment_providers(request: Request) -> PaymentProviders:
    """Return the providers chosen at application startup; empty while the school takes no payments."""
    return getattr(request.app.state, "payment_providers", {})


PaymentProvidersDep = Annotated[PaymentProviders, Depends(get_payment_providers)]


def get_site_url(request: Request) -> str:
    """Return the address of the site from the settings loaded at application startup."""
    return getattr(request.app.state, "site_url", DEFAULT_SITE_URL)


def get_package_service(session: DbDep) -> PackageService:
    """Return the service of the packages for the request's session."""
    return PackageService(session)


PackageServiceDep = Annotated[PackageService, Depends(get_package_service)]


def get_payment_service(
    session: DbDep, providers: PaymentProvidersDep, site_url: Annotated[str, Depends(get_site_url)]
) -> PaymentService:
    """Return the service of the payments for the request's session."""
    return PaymentService(session, providers, site_url)


PaymentServiceDep = Annotated[PaymentService, Depends(get_payment_service)]


async def get_buyer(actor: ActorDep) -> Actor:
    """Return the signed-in user if they are a student: only students have a balance of lessons.

    Raises:
        WrongRoleError: The user is a teacher or an admin.
    """
    if actor.role != "student":
        raise WrongRoleError("Only students buy lessons")
    return actor


BuyerDep = Annotated[Actor, Depends(get_buyer)]
