"""The regular check of the payments that wait: a provider's notification may be lost."""

import asyncio
import logging
from datetime import UTC, datetime, timedelta

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.exceptions import PaymentsUnavailableError
from app.modules.payments.providers.base import PaymentProviders, PaymentStatus
from app.modules.payments.repository import PaymentRepository
from app.modules.payments.service import PaymentService

logger = logging.getLogger(__name__)

CHECKED: frozenset[PaymentStatus] = frozenset({"pending", "expired", "failed"})
"""Payments money may still come for: a Pix paid late, or another card after the first was refused."""

CHECKED_FOR = timedelta(days=1)
"""How long after its start a payment is checked; later only a notification moves it."""

MAX_CHECKED = 100
"""At most this many payments in one pass; the rest get their turn in the next ones."""


class PaymentWatch:
    """Asks the providers about the payments that wait."""

    def __init__(
        self, sessions: async_sessionmaker[AsyncSession], providers: PaymentProviders, site_url: str
    ) -> None:
        """Store what the checks need.

        Args:
            sessions: Opens a database session.
            providers: Who takes the money for each method on offer.
            site_url: Address of the site.
        """
        self._sessions = sessions
        self._providers = providers
        self._site_url = site_url
        self._by_name = {provider.name: provider for provider in providers.values()}
        self._turns: dict[tuple[str, str], int] = {}
        self._turn = 0

    async def run(self, interval: float) -> None:
        """Check the payments every ``interval`` seconds until cancelled; a failed pass is logged."""
        while True:
            await asyncio.sleep(interval)
            try:
                await self.check()
            except Exception:
                logger.exception("The check of the waiting payments failed")

    async def check(self) -> None:
        """Check the payments that wait: those never checked first, then those checked longest ago.

        A provider that does not answer is left until next time. The payment it failed on has had its
        turn, so one that always fails never keeps the others from being checked.
        """
        async with self._sessions() as session:
            await PaymentService(session, self._providers, self._site_url).give_up_unanswered()
            waiting = await PaymentRepository(session).to_check(CHECKED, datetime.now(UTC) - CHECKED_FOR)
        waiting = [payment for payment in waiting if payment[0] in self._by_name]
        self._turns = {payment: self._turns[payment] for payment in waiting if payment in self._turns}
        waiting.sort(key=lambda payment: self._turns.get(payment, 0))
        silent: set[str] = set()
        for payment in waiting[:MAX_CHECKED]:
            name, external_id = payment
            if name in silent:
                continue
            self._turn += 1
            self._turns[payment] = self._turn
            async with self._sessions() as session:
                try:
                    await PaymentService(session, self._providers, self._site_url).check(
                        self._by_name[name], external_id
                    )
                except PaymentsUnavailableError:
                    silent.add(name)
                except Exception:
                    logger.exception("The check of payment %s of %s failed", external_id, name)
