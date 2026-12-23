"""The ledger of lessons in the database."""

from collections.abc import Iterable

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.balance.models import LessonKind, LessonLedgerModel


class LedgerRepository:
    """Reads the ledger and adds rows to it; there is no way to change or delete one. Never commits."""

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: The request's database session.
        """
        self._session = session

    async def add(self, entry: LessonLedgerModel) -> LessonLedgerModel:
        """Add a row.

        Raises:
            IntegrityError: The lesson was already charged, the payment already credited or the key
                already used, or the amount is zero.
        """
        self._session.add(entry)
        await self._session.flush()
        return entry

    async def by_key(self, actor_id: int, key: str) -> LessonLedgerModel | None:
        """Return the row this person made by hand with this key, or None."""
        query = select(LessonLedgerModel).where(
            LessonLedgerModel.actor_id == actor_id, LessonLedgerModel.idempotency_key == key
        )
        return (await self._session.execute(query)).scalar_one_or_none()

    async def total(self, student_id: int) -> dict[LessonKind, int]:
        """Return the student's balance of each lesson kind that has rows; a kind without rows is absent."""
        return (await self.totals([student_id])).get(student_id, {})

    async def totals(self, student_ids: Iterable[int]) -> dict[int, dict[LessonKind, int]]:
        """Return the balances of these students with one query; a student without rows is absent."""
        ids = set(student_ids)
        if not ids:
            return {}
        rows = await self._session.execute(
            select(
                LessonLedgerModel.student_id,
                LessonLedgerModel.lesson_kind,
                func.sum(LessonLedgerModel.amount),
            )
            .where(LessonLedgerModel.student_id.in_(ids))
            .group_by(LessonLedgerModel.student_id, LessonLedgerModel.lesson_kind),
        )
        totals: dict[int, dict[LessonKind, int]] = {}
        for student_id, lesson_kind, amount in rows.all():
            totals.setdefault(student_id, {})[lesson_kind] = int(amount)
        return totals

    async def lesson_entries(
        self, lesson_id: int, student_ids: Iterable[int]
    ) -> dict[int, LessonLedgerModel]:
        """Return the newest row about this lesson of each of these students, with one query.

        A student the lesson was never charged to is absent.
        """
        ids = set(student_ids)
        if not ids:
            return {}
        rows = await self._session.execute(
            select(LessonLedgerModel)
            .where(LessonLedgerModel.lesson_id == lesson_id, LessonLedgerModel.student_id.in_(ids))
            .order_by(LessonLedgerModel.id),
        )
        return {row.student_id: row for row in rows.scalars()}

    async def history(self, student_id: int, before: int | None, limit: int) -> list[LessonLedgerModel]:
        """Return the student's rows, newest first.

        Args:
            student_id: Whose rows.
            before: The id of the last row already received; only older ones are returned.
            limit: At most this many rows.
        """
        query = (
            select(LessonLedgerModel)
            .where(LessonLedgerModel.student_id == student_id)
            .order_by(LessonLedgerModel.id.desc())
            .limit(limit)
        )
        if before is not None:
            query = query.where(LessonLedgerModel.id < before)
        return list((await self._session.execute(query)).scalars().all())
