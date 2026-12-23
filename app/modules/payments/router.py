"""Buying lessons: a student pays, the admin sets prices and refunds, a provider notifies."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Header, Query, Request, status

from app.core.exceptions import (
    PaymentProviderNotFoundError,
    PaymentsUnavailableError,
    WebhookSignatureError,
)
from app.core.schemas import EntityId, ErrorResponses, IdempotencyKey, PathId
from app.modules.auth.dependencies import AdminDep
from app.modules.payments.dependencies import (
    BuyerDep,
    PackageServiceDep,
    PaymentProvidersDep,
    PaymentServiceDep,
)
from app.modules.payments.providers.base import BadSignatureError, ProviderError, RawWebhook
from app.modules.payments.schemas import (
    MAX_PAYMENTS_PAGE,
    PAYMENTS_PAGE,
    AdminPackage,
    AdminPayment,
    Package,
    PackageUpdate,
    Payment,
    PaymentCreate,
    Shop,
)

my_payments_router = APIRouter(tags=["payments"], prefix="/api/my")
payments_router = APIRouter(tags=["payments"], prefix="/api/payments")

MAX_NOTIFICATION = 256 * 1024
"""Longest notification that is read, in bytes: a real one is a few kilobytes."""

_NOT_A_STUDENT: ErrorResponses = {
    status.HTTP_409_CONFLICT: {"description": "`data.code` = `wrong_role`: only students buy lessons"}
}
_NO_PAYMENT: ErrorResponses = {
    status.HTTP_404_NOT_FOUND: {"description": "`data.code` = `payment_not_found`"}
}
_NO_PACKAGE: ErrorResponses = {
    status.HTTP_404_NOT_FOUND: {"description": "`data.code` = `package_not_found`"}
}
_NO_ANSWER: ErrorResponses = {
    status.HTTP_503_SERVICE_UNAVAILABLE: {
        "description": "`data.code` = `payments_unavailable`: send the same request again"
    }
}


@my_payments_router.get("/packages", responses=_NOT_A_STUDENT)
async def my_packages(_: BuyerDep, packages: PackageServiceDep, providers: PaymentProvidersDep) -> Shop:
    """List what a student can buy and how; both lists are empty while the school takes no payments."""
    if not providers:
        return Shop(methods=[], packages=[])
    on_sale = [Package.model_validate(package) for package in await packages.on_sale()]
    return Shop(methods=list(providers), packages=on_sale)


@my_payments_router.get("/payments", responses=_NOT_A_STUDENT)
async def my_payments(buyer: BuyerDep, payments: PaymentServiceDep) -> list[Payment]:
    """List the student's own last 20 payments, newest first."""
    return await payments.last_of_student(buyer.id)


@payments_router.post(
    "",
    responses=_NO_PACKAGE
    | _NO_ANSWER
    | {
        status.HTTP_409_CONFLICT: {
            "description": "`data.code` = `wrong_role` (not a student), `payment_key_reused` (the "
            "`Idempotency-Key` belongs to another payment), `too_many_payments` (5 unpaid in the last hour)"
        }
    },
)
async def start_payment(
    buyer: BuyerDep,
    body: PaymentCreate,
    payments: PaymentServiceDep,
    idempotency_key: Annotated[IdempotencyKey, Header(alias="Idempotency-Key")],
) -> Payment:
    """Start buying a package.

    Sent again with the same `Idempotency-Key` it returns the same payment, so a request without an
    answer is safe to repeat.
    """
    return await payments.start(buyer.id, idempotency_key, body)


@payments_router.get("")
async def list_payments(
    _: AdminDep,
    payments: PaymentServiceDep,
    before: Annotated[EntityId | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=MAX_PAYMENTS_PAGE)] = PAYMENTS_PAGE,
) -> list[AdminPayment]:
    """List everyone's payments, newest first; `before` is the last `id` received (admin only)."""
    return await payments.everyones(before, limit)


@payments_router.get("/packages")
async def list_packages(_: AdminDep, packages: PackageServiceDep) -> list[AdminPackage]:
    """List every package, also those not on sale (admin only)."""
    return [AdminPackage.model_validate(package) for package in await packages.every()]


@payments_router.patch("/packages/{package_id}", responses=_NO_PACKAGE)
async def change_package(
    _: AdminDep, package_id: PathId, body: PackageUpdate, packages: PackageServiceDep
) -> AdminPackage:
    """Change the price of a package or take it off sale; started payments keep their price (admin only)."""
    return AdminPackage.model_validate(await packages.change(package_id, body.price_cents, body.is_active))


@payments_router.post("/webhooks/{provider_name}")
async def take_notification(
    provider_name: str, request: Request, payments: PaymentServiceDep, providers: PaymentProvidersDep
) -> None:
    """Take a provider's notification about a payment. No sign-in: the provider signs it.

    Only the payment's id is taken from it, the rest is asked from the provider. Any answer but 200
    makes the provider send it again.
    """
    provider = next((p for p in providers.values() if p.name == provider_name), None)
    if provider is None:
        raise PaymentProviderNotFoundError("No such payment provider")
    body = bytearray()
    async for part in request.stream():
        body += part
        if len(body) > MAX_NOTIFICATION:
            raise WebhookSignatureError("The notification is too long to be the provider's")
    webhook = RawWebhook(headers=dict(request.headers), query=dict(request.query_params), body=bytes(body))
    try:
        external_id = await provider.read_webhook(webhook)
    except BadSignatureError:
        raise WebhookSignatureError("The notification is not signed by the provider") from None
    except ProviderError:
        raise PaymentsUnavailableError("The signature cannot be checked now") from None
    if external_id is not None:
        await payments.check(provider, external_id)


@payments_router.get("/{public_id}", responses=_NO_PAYMENT | _NOT_A_STUDENT)
async def show_payment(public_id: uuid.UUID, buyer: BuyerDep, payments: PaymentServiceDep) -> Payment:
    """Return the student's own payment as the school knows it now; ask again to follow it."""
    return await payments.of_student(buyer.id, public_id)


@payments_router.post(
    "/{public_id}/refund",
    responses=_NO_PAYMENT
    | _NO_ANSWER
    | {status.HTTP_409_CONFLICT: {"description": "`data.code` = `payment_not_paid`"}},
)
async def refund_payment(public_id: uuid.UUID, _: AdminDep, payments: PaymentServiceDep) -> AdminPayment:
    """Give all the money back and take all the lessons of the package (admin only)."""
    return await payments.refund(public_id)
