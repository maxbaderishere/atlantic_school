"""The balances of the students: reading them and adding rows to the ledger."""

import logging
from collections.abc import Collection
from dataclasses import dataclass
from datetime import datetime
from typing import get_args

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import EntryKeyReusedError, PersonNotFoundError, WrongRoleError
from app.modules.balance.models import LessonKind, LessonLedgerModel
from app.modules.balance.repository import LedgerRepository
from app.modules.balance.schemas import Balance, KindBalance, LedgerEntry
from app.modules.users.roles import Actor
from app.modules.users.service import UserService

logger = logging.getLogger(__name__)

LOW_BALANCE = 2
"""A balance with entries and this many lessons left, or fewer, is low."""


@dataclass(frozen=True, slots=True)
class ChargedLesson:
    """What the ledger has to know about a lesson of the schedule.

    Attributes:
        id: The lesson's id.
        starts_at: When it starts; kept in the history after the lesson is deleted.
    """

    id: int
    starts_at: datetime


class BalanceService:
    """Balances and the rows of the ledger. Never commits.

    A charge or a return belongs to the transaction of the caller: it is committed together with
    what caused it, or not at all. The balance is never read in order to write a new one: rows are
    only added. Calling ``charge_lesson``, ``return_lesson`` or ``charge_again`` again changes nothing.
    """

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: The request's database session.
        """
        self._ledger = LedgerRepository(session)
        self._users = UserService(session)

    async def of(self, student_id: int) -> Balance:
        """Return both balances of the student."""
        totals = await self._ledger.total(student_id)

        def kind(lesson_kind: LessonKind) -> KindBalance:
            left = totals.get(lesson_kind, 0)
            used = lesson_kind in totals
            return KindBalance(left=left, low=used and left <= LOW_BALANCE, used=used)

        return Balance(tracked=bool(totals), group=kind("group"), individual=kind("individual"))

    async def tracked(self, student_ids: Collection[int]) -> set[int]:
        """Return those of these people who have any row, so their lessons are counted. One query."""
        return set(await self._ledger.totals(student_ids))

    async def used_up(self, student_ids: Collection[int]) -> dict[int, set[LessonKind]]:
        """Return the lesson kinds each of these students has no lessons left of. One query.

        A student whose lessons are not counted is absent. For a counted one a kind without rows
        has nothing left.
        """
        totals = await self._ledger.totals(student_ids)
        return {
            student_id: {kind for kind in get_args(LessonKind) if kinds.get(kind, 0) <= 0}
            for student_id, kinds in totals.items()
        }

    async def of_person(self, person_id: int) -> Balance:
        """Return the balances of a person the admin names.

        Raises:
            PersonNotFoundError: No such person.
            WrongRoleError: The person is not a student.
        """
        await self._require_student(person_id)
        return await self.of(person_id)

    async def history(self, student_id: int, before: int | None, limit: int) -> list[LedgerEntry]:
        """Return the student's rows, newest first.

        Args:
            student_id: Whose rows.
            before: The id of the last row already received; only older ones are returned.
            limit: At most this many rows.
        """
        rows = await self._ledger.history(student_id, before, limit)
        return [LedgerEntry.model_validate(row) for row in rows]

    async def adjust(
        self,
        actor: Actor,
        student_id: int,
        lesson_kind: LessonKind,
        amount: int,
        comment: str,
        key: str | None = None,
    ) -> Balance:
        """Add or take lessons by hand and return the new balance.

        Raises:
            PersonNotFoundError: No such person.
            WrongRoleError: The person is not a student.
            IntegrityError: The amount is zero, or this person already made an entry with this key.
        """
        await self._require_student(student_id)
        await self._ledger.add(
            LessonLedgerModel(
                student_id=student_id,
                lesson_kind=lesson_kind,
                amount=amount,
                kind="manual",
                comment=comment,
                actor_id=actor.id,
                idempotency_key=key,
            )
        )
        return await self.of(student_id)

    async def adjusted(
        self, actor: Actor, student_id: int, lesson_kind: LessonKind, amount: int, comment: str, key: str
    ) -> bool:
        """Return whether this person has already made this very entry with this key.

        Raises:
            EntryKeyReusedError: The key belongs to another entry.
        """
        entry = await self._ledger.by_key(actor.id, key)
        if entry is None:
            return False
        made = (entry.student_id, entry.lesson_kind, entry.amount, entry.comment)
        if made != (student_id, lesson_kind, amount, comment):
            raise EntryKeyReusedError("This key belongs to another entry")
        return True

    async def add_paid(self, student_id: int, payment_id: int, lesson_kind: LessonKind, lessons: int) -> None:
        """Add the lessons of a payment.

        Raises:
            IntegrityError: They were already added.
        """
        await self._ledger.add(
            LessonLedgerModel(
                student_id=student_id,
                lesson_kind=lesson_kind,
                amount=lessons,
                kind="purchase",
                payment_id=payment_id,
            )
        )

    async def take_refunded(
        self, student_id: int, payment_id: int, lesson_kind: LessonKind, lessons: int
    ) -> None:
        """Take the lessons of a payment back, even those already used: the balance may become a debt.

        Raises:
            IntegrityError: They were already taken back.
        """
        await self._ledger.add(
            LessonLedgerModel(
                student_id=student_id,
                lesson_kind=lesson_kind,
                amount=-lessons,
                kind="refund",
                payment_id=payment_id,
            )
        )

    async def charge_lesson(
        self,
        lesson: ChargedLesson,
        lesson_kind: LessonKind,
        student_ids: Collection[int],
        actor: Actor,
    ) -> None:
        """Take one lesson of this kind from each of these students.

        A student without any row is not counted and pays nothing. One this lesson was already
        charged to is left alone, even if it was given back since: ``charge_again`` is for that.
        """
        tracked = await self._ledger.totals(student_ids)
        charged = await self._ledger.lesson_entries(lesson.id, tracked)
        for student_id in sorted(tracked.keys() - charged.keys()):
            await self._ledger.add(
                LessonLedgerModel(
                    student_id=student_id,
                    lesson_kind=lesson_kind,
                    amount=-1,
                    kind="lesson",
                    lesson_id=lesson.id,
                    lesson_starts_at=lesson.starts_at,
                    actor_id=actor.id,
                )
            )

    async def return_lesson(self, lesson: ChargedLesson, student_ids: Collection[int], actor: Actor) -> None:
        """Give the lesson back to those of these students who are charged for it now.

        It goes back to the balance it was taken from. Call it before the lesson is deleted:
        afterwards its rows no longer say which lesson they were for.
        """
        latest = await self._ledger.lesson_entries(lesson.id, student_ids)
        for student_id, entry in sorted(latest.items()):
            if entry.kind != "lesson":
                continue
            await self._ledger.add(
                LessonLedgerModel(
                    student_id=student_id,
                    lesson_kind=entry.lesson_kind,
                    amount=-entry.amount,
                    kind="lesson_return",
                    lesson_id=lesson.id,
                    lesson_starts_at=entry.lesson_starts_at,
                    round=entry.round,
                    actor_id=actor.id,
                )
            )

    async def charge_again(self, lesson: ChargedLesson, student_ids: Collection[int], actor: Actor) -> None:
        """Charge the lesson once more to those of these students it was charged to and given back.

        It is taken from the same balance as before. Those never charged for it (the lesson passed
        before their lessons were counted) still pay nothing.
        """
        latest = await self._ledger.lesson_entries(lesson.id, student_ids)
        for student_id, entry in sorted(latest.items()):
            if entry.kind != "lesson_return":
                continue
            await self._ledger.add(
                LessonLedgerModel(
                    student_id=student_id,
                    lesson_kind=entry.lesson_kind,
                    amount=-entry.amount,
                    kind="lesson",
                    lesson_id=lesson.id,
                    lesson_starts_at=lesson.starts_at,
                    round=entry.round + 1,
                    actor_id=actor.id,
                )
            )

    async def _require_student(self, person_id: int) -> None:
        user = await self._users.get(person_id)
        if user is None:
            raise PersonNotFoundError("No such person")
        if user.role != "student":
            raise WrongRoleError("Only students have a balance of lessons")


class BalanceDesk:
    """The admin's entries by hand, which are a transaction of their own. Commits.

    ``BalanceService`` never commits, because a charge belongs to the transaction of the lesson.
    Nothing else causes a hand entry, so this wrapper commits it.
    """

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: The request's database session.
        """
        self._session = session
        self._balance = BalanceService(session)

    async def adjust(
        self,
        actor: Actor,
        student_id: int,
        lesson_kind: LessonKind,
        amount: int,
        comment: str,
        key: str | None = None,
    ) -> Balance:
        """Add or take lessons by hand, commit, and return the new balance.

        Args:
            actor: Who makes the entry.
            student_id: Whose balance.
            lesson_kind: Which of the two balances.
            amount: Lessons to add (positive) or take (negative).
            comment: Why.
            key: The same key again changes nothing and returns the balance as it is now.

        Raises:
            PersonNotFoundError: No such person.
            WrongRoleError: The person is not a student.
            EntryKeyReusedError: The key belongs to another entry.
        """
        entry = (actor, student_id, lesson_kind, amount, comment)
        if key is not None and await self._balance.adjusted(*entry, key):
            return await self._balance.of(student_id)
        try:
            balance = await self._balance.adjust(*entry, key)
            await self._session.commit()
        except IntegrityError:
            # the same request, sent twice at once, was written by the other one
            await self._session.rollback()
            if key is None or not await self._balance.adjusted(*entry, key):
                raise
            return await self._balance.of(student_id)
        logger.info(
            "Balance of user %s changed by %+d %s lessons by user %s",
            student_id,
            amount,
            lesson_kind,
            actor.id,
        )
        return balance
