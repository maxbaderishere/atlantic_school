"""FastAPI dependencies of the balance module."""

from typing import Annotated

from fastapi import Depends

from app.core.dependencies import DbDep
from app.modules.balance.service import BalanceDesk, BalanceService


def get_balance_service(session: DbDep) -> BalanceService:
    """Return the balance service of the request's session."""
    return BalanceService(session)


BalanceServiceDep = Annotated[BalanceService, Depends(get_balance_service)]


def get_balance_desk(session: DbDep) -> BalanceDesk:
    """Return the service of hand entries of the request's session."""
    return BalanceDesk(session)


BalanceDeskDep = Annotated[BalanceDesk, Depends(get_balance_desk)]
