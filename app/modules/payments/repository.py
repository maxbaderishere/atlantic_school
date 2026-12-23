"""Packages and payments in the database."""

import uuid
from collections.abc import Collection
from datetime import datetime

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.payments.models import LessonPackageModel, PaymentModel
from app.modules.payments.providers.base import PaymentStatus


class PackageRepository:
    """Reads the packages. Never commits."""

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: The request's database session.
        """
        self._session = session

    async def list_all(self, *, active_only: bool = False) -> list[LessonPackageModel]:
        """Return the packages in their order."""
        query = select(LessonPackageModel).order_by(LessonPackageModel.position, LessonPackageModel.id)
        if active_only:
            query = query.where(LessonPackageModel.is_active)
        return list((await self._session.execute(query)).scalars())

    async def get(self, package_id: int) -> LessonPackageModel | None:
        """Return the package with this id, or None."""
        return await self._session.get(LessonPackageModel, package_id)


class PaymentRepository:
    """Reads and adds payments. Never commits."""

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: A database session.
        """
        self._session = session

    async def add(self, payment: PaymentModel) -> None:
        """Add a payment.

        Raises:
            IntegrityError: The student already has a payment with this key.
        """
        self._session.add(payment)
        await self._session.flush()

    async def by_public_id(self, public_id: uuid.UUID, *, lock: bool = False) -> PaymentModel | None:
        """Return the payment, or None.

        Args:
            public_id: What the payment is known by.
            lock: Hold its row until the transaction ends, and read it again.
        """
        query = select(PaymentModel).where(PaymentModel.public_id == public_id)
        if lock:
            query = query.with_for_update().execution_options(populate_existing=True)
        return (await self._session.execute(query)).scalar_one_or_none()

    async def by_key(self, student_id: int, key: str) -> PaymentModel | None:
        """Return the student's payment that was started with this key, or None."""
        query = select(PaymentModel).where(
            PaymentModel.student_id == student_id, PaymentModel.idempotency_key == key
        )
        return (await self._session.execute(query)).scalar_one_or_none()

    async def by_external_id(
        self, provider: str, external_id: str, *, lock: bool = False
    ) -> PaymentModel | None:
        """Return the payment with this id at the provider, or None.

        Args:
            provider: The provider's name.
            external_id: The payment's id there.
            lock: Hold its row until the transaction ends, and read it again.
        """
        query = select(PaymentModel).where(
            PaymentModel.provider == provider, PaymentModel.external_id == external_id
        )
        if lock:
            query = query.with_for_update().execution_options(populate_existing=True)
        return (await self._session.execute(query)).scalar_one_or_none()

    async def count_pending(self, student_id: int, since: datetime) -> int:
        """Return how many payments the student started after this moment and has not paid."""
        query = (
            select(func.count())
            .select_from(PaymentModel)
            .where(
                PaymentModel.student_id == student_id,
                PaymentModel.status == "pending",
                PaymentModel.created_at > since,
            )
        )
        return (await self._session.execute(query)).scalar_one()

    async def of_student(self, student_id: int, limit: int) -> list[PaymentModel]:
        """Return the student's last payments, newest first."""
        query = (
            select(PaymentModel)
            .where(PaymentModel.student_id == student_id)
            .order_by(PaymentModel.id.desc())
            .limit(limit)
        )
        return list((await self._session.execute(query)).scalars())

    async def page(self, before: int | None, limit: int) -> list[PaymentModel]:
        """Return everyone's payments, newest first; only those older than ``before`` if it is given."""
        query = select(PaymentModel).order_by(PaymentModel.id.desc()).limit(limit)
        if before is not None:
            query = query.where(PaymentModel.id < before)
        return list((await self._session.execute(query)).scalars())

    async def expire_unanswered(self, started_before: datetime) -> list[uuid.UUID]:
        """End the payments started before this moment that the provider never gave an id; return them."""
        query = (
            update(PaymentModel)
            .where(
                PaymentModel.status == "pending",
                PaymentModel.external_id.is_(None),
                PaymentModel.created_at < started_before,
            )
            .values(status="expired")
            .returning(PaymentModel.public_id)
        )
        return list((await self._session.execute(query)).scalars())

    async def to_check(
        self, statuses: Collection[PaymentStatus], since: datetime, limit: int
    ) -> list[tuple[str, str]]:
        """Return ``(provider, external_id)`` of the payments started after this moment, newest first.

        Those the provider has not given an id yet are left out: there is nothing to ask about.
        """
        query = (
            select(PaymentModel.provider, PaymentModel.external_id)
            .where(
                PaymentModel.status.in_(statuses),
                PaymentModel.created_at > since,
                PaymentModel.external_id.is_not(None),
            )
            .order_by(PaymentModel.id.desc())
            .limit(limit)
        )
        return [
            (provider, external_id) for provider, external_id in (await self._session.execute(query)).all()
        ]
