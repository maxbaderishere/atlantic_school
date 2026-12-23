"""Balances of lessons: a student reads his own, the admin reads and changes anyone's."""

from typing import Annotated

from fastapi import APIRouter, Header, Query, status

from app.core.schemas import EntityId, ErrorResponses, IdempotencyKey, PathId
from app.modules.auth.dependencies import ActorDep, AdminDep
from app.modules.balance.dependencies import BalanceDeskDep, BalanceServiceDep
from app.modules.balance.schemas import (
    HISTORY_PAGE,
    MAX_HISTORY_PAGE,
    Balance,
    BalanceAdjustment,
    LedgerEntry,
)

my_balance_router = APIRouter(tags=["balance"], prefix="/api/my/balance")
people_balance_router = APIRouter(tags=["balance"], prefix="/api/people")

_PERSON_ERRORS: ErrorResponses = {
    status.HTTP_404_NOT_FOUND: {"description": "`data.code` = `person_not_found`"},
    status.HTTP_409_CONFLICT: {"description": "`data.code` = `wrong_role`: the person is not a student"},
}


@my_balance_router.get("")
async def my_balance(actor: ActorDep, balance: BalanceServiceDep) -> Balance:
    """Return the user's own balance of group and individual lessons."""
    return await balance.of(actor.id)


@my_balance_router.get("/history")
async def my_balance_history(
    actor: ActorDep,
    balance: BalanceServiceDep,
    before: Annotated[EntityId | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=MAX_HISTORY_PAGE)] = HISTORY_PAGE,
) -> list[LedgerEntry]:
    """List the user's own changes of the balance, newest first; `before` is the last `id` received."""
    return await balance.history(actor.id, before, limit)


@people_balance_router.get("/{person_id}/balance", responses=_PERSON_ERRORS)
async def person_balance(actor: AdminDep, person_id: PathId, balance: BalanceServiceDep) -> Balance:
    """Return a student's balance (admin only)."""
    return await balance.of_person(person_id)


@people_balance_router.post(
    "/{person_id}/balance",
    responses=_PERSON_ERRORS
    | {
        status.HTTP_409_CONFLICT: {
            "description": "`data.code` = `wrong_role` (not a student), `entry_key_reused` (the "
            "`Idempotency-Key` belongs to another entry)"
        }
    },
)
async def adjust_person_balance(
    actor: AdminDep,
    person_id: PathId,
    body: BalanceAdjustment,
    desk: BalanceDeskDep,
    idempotency_key: Annotated[IdempotencyKey | None, Header(alias="Idempotency-Key")] = None,
) -> Balance:
    """Add or take a student's lessons by hand and return the new balance (admin only).

    Sent again with the same `Idempotency-Key` it changes nothing, so a request without an answer
    is safe to repeat.
    """
    return await desk.adjust(actor, person_id, body.lesson_kind, body.amount, body.comment, idempotency_key)
