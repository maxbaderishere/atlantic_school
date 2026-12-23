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

CHECKED: frozenset[PaymentStatus] = frozenset({"pending", "expired"})
"""An expired payment may still be paid: the money of a Pix can come late."""

CHECKED_FOR = timedelta(days=1)
"""How long after its start a payment is checked; later only a notification moves it."""

MAX_CHECKED = 100
"""At most this many payments in one pass, the newest first."""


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
        self._failed: dict[tuple[str, str], int] = {}
        self._failures = 0

    async def run(self, interval: float) -> None:
        """Check the payments every ``interval`` seconds until cancelled; a failed pass is logged."""
        while True:
            await asyncio.sleep(interval)
            try:
                await self.check()
            except Exception:
                logger.exception("The check of the waiting payments failed")

    async def check(self) -> None:
        """Check every payment that waits once.

        A provider that does not answer is left until next time. The payment it failed on is then the
        last in the queue, so one that always fails never keeps the others from being checked.
        """
        async with self._sessions() as session:
            await PaymentService(session, self._providers, self._site_url).give_up_unanswered()
            waiting = await PaymentRepository(session).to_check(
                CHECKED, datetime.now(UTC) - CHECKED_FOR, MAX_CHECKED
            )
        self._failed = {payment: self._failed[payment] for payment in waiting if payment in self._failed}
        silent: set[str] = set()
        for name, external_id in sorted(waiting, key=lambda payment: self._failed.get(payment, 0)):
            provider = self._by_name.get(name)
            if provider is None or name in silent:
                continue
            async with self._sessions() as session:
                try:
                    await PaymentService(session, self._providers, self._site_url).check(
                        provider, external_id
                    )
                except PaymentsUnavailableError:
                    silent.add(name)
                    self._put_off(name, external_id)
                except Exception:
                    logger.exception("The check of payment %s of %s failed", external_id, name)
                    self._put_off(name, external_id)
                else:
                    self._failed.pop((name, external_id), None)

    def _put_off(self, name: str, external_id: str) -> None:
        """Remember the failure: the later it was, the later the payment's next turn."""
        self._failures += 1
        self._failed[name, external_id] = self._failures
