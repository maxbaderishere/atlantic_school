"""Buying lessons: the packages, the payments and what they do to the balance."""

import logging
import uuid
from collections.abc import Mapping
from datetime import UTC, datetime, timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import (
    PackageNotFoundError,
    PaymentKeyReusedError,
    PaymentNotFoundError,
    PaymentNotPaidError,
    PaymentsUnavailableError,
    TooManyPaymentsError,
)
from app.modules.balance.models import LessonKind
from app.modules.balance.service import BalanceService
from app.modules.payments.models import LessonPackageModel, PaymentModel
from app.modules.payments.providers.base import (
    Checkout,
    Money,
    NoSuchPaymentError,
    PaymentProvider,
    PaymentProviders,
    PaymentRequest,
    PaymentStatus,
    PixCheckout,
    ProviderError,
    ProviderPayment,
)
from app.modules.payments.repository import PackageRepository, PaymentRepository
from app.modules.payments.schemas import (
    CHECKOUT,
    AdminPayment,
    Payment,
    PaymentCreate,
    PaymentSummary,
    PixCheckoutBody,
    RedirectCheckoutBody,
)
from app.modules.users.schemas import PersonRef
from app.modules.users.service import UserService

logger = logging.getLogger(__name__)

PAYMENT_LIFETIME = timedelta(hours=1)
"""How long a payment can be paid."""

MAX_UNPAID = 5
UNPAID_WINDOW = timedelta(hours=1)
"""A student may start this many payments within this time without paying them."""

MY_PAYMENTS = 20
"""How many of their last payments a student sees."""

_NEXT: Mapping[PaymentStatus, frozenset[PaymentStatus]] = {
    "pending": frozenset({"paid", "failed", "expired", "cancelled", "refunded", "charged_back"}),
    # the money may come late
    "failed": frozenset({"paid"}),
    "expired": frozenset({"paid"}),
    "cancelled": frozenset({"paid"}),
    "paid": frozenset({"refunded", "charged_back"}),
    "refunded": frozenset(),
    "charged_back": frozenset(),
}
"""Where a payment may go from each status. Answers of a provider may come in any order, so a move
that is not here is an old answer and changes nothing."""

_LESSONS_IN_PORTUGUESE: Mapping[LessonKind, tuple[str, str]] = {
    "group": ("aula em grupo", "aulas em grupo"),
    "individual": ("aula individual", "aulas individuais"),
}


class PackageService:
    """The packages on sale."""

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: The request's database session.
        """
        self._session = session
        self._packages = PackageRepository(session)

    async def on_sale(self) -> list[LessonPackageModel]:
        """Return the packages a student can buy, in their order."""
        return await self._packages.list_all(active_only=True)

    async def every(self) -> list[LessonPackageModel]:
        """Return all packages, in their order."""
        return await self._packages.list_all()

    async def change(
        self, package_id: int, price_cents: int | None, is_active: bool | None
    ) -> LessonPackageModel:
        """Change the price or the sale of a package; None leaves it as it is. Commits.

        Raises:
            PackageNotFoundError: No such package.
        """
        package = await self._packages.get(package_id)
        if package is None:
            raise PackageNotFoundError("No such package")
        if price_cents is not None:
            package.price_cents = price_cents
        if is_active is not None:
            package.is_active = is_active
        await self._session.commit()
        logger.info(
            "Package %s now costs %s cents, on sale: %s", package.id, package.price_cents, package.is_active
        )
        return package


class PaymentService:
    """The way of a payment. Commits.

    ``_settle`` is the only place where a payment is paid or refunded and the balance changes, and it
    believes only what the provider itself says. No provider is ever called inside a transaction: the
    network may be slow, and the row of the payment has to be there whatever the provider answers.
    """

    def __init__(self, session: AsyncSession, providers: PaymentProviders, site_url: str) -> None:
        """Store what the service works with.

        Args:
            session: A database session.
            providers: Who takes the money for each method on offer.
            site_url: Address of the site, where the payer comes back to.
        """
        self._session = session
        self._providers = providers
        self._site_url = site_url.rstrip("/")
        self._packages = PackageRepository(session)
        self._payments = PaymentRepository(session)
        self._balance = BalanceService(session)
        self._users = UserService(session)

    async def start(self, student_id: int, key: str, wanted: PaymentCreate) -> Payment:
        """Start a payment, or continue the one this key already belongs to.

        Args:
            student_id: Who buys.
            key: The page's idempotency key.
            wanted: What to buy and how to pay.

        Raises:
            PaymentKeyReusedError: The key belongs to a payment for another package or method.
            PackageNotFoundError: No such package on sale.
            TooManyPaymentsError: The student has too many payments waiting.
            PaymentsUnavailableError: The method is off or its provider did not answer; the same key
                again continues the payment.
        """
        payment = await self._payments.by_key(student_id, key)
        if payment is None:
            payment = await self._add(student_id, key, wanted)
        if (payment.package_id, payment.method) != (wanted.package_id, wanted.method):
            raise PaymentKeyReusedError("This key belongs to another payment")
        if payment.status == "pending" and payment.checkout is None:
            payment = await self._ask_provider(payment, wanted.payer_email)
        return _as_seen_by_student(payment)

    async def of_student(self, student_id: int, public_id: uuid.UUID) -> Payment:
        """Return the student's own payment.

        Raises:
            PaymentNotFoundError: No such payment, or someone else's.
        """
        payment = await self._payments.by_public_id(public_id)
        if payment is None or payment.student_id != student_id:
            raise PaymentNotFoundError("No such payment")
        return _as_seen_by_student(payment)

    async def last_of_student(self, student_id: int) -> list[Payment]:
        """Return the student's last payments, newest first."""
        return [_as_seen_by_student(p) for p in await self._payments.of_student(student_id, MY_PAYMENTS)]

    async def everyones(self, before: int | None, limit: int) -> list[AdminPayment]:
        """Return the payments of all students, newest first.

        Args:
            before: The id of the last payment already received; only older ones are returned.
            limit: At most this many.
        """
        return await self._as_seen_by_admin(await self._payments.page(before, limit))

    async def refund(self, public_id: uuid.UUID) -> AdminPayment:
        """Give all the money back and take all the lessons of the package.

        Raises:
            PaymentNotFoundError: No such payment.
            PaymentNotPaidError: It is not paid, or already refunded.
            PaymentsUnavailableError: The provider is off or did not answer; asking again does not
                refund twice.
        """
        payment = await self._payments.by_public_id(public_id)
        if payment is None:
            raise PaymentNotFoundError("No such payment")
        if payment.status != "paid" or payment.external_id is None:
            raise PaymentNotPaidError("Only a paid payment can be refunded")
        provider = self._provider_named(payment.provider)
        await self._session.commit()  # ends the transaction: the network must not hold a connection
        try:
            answer = await provider.refund(payment.external_id, key=str(uuid.uuid5(public_id, "refund")))
        except ProviderError as exc:
            raise _unavailable(provider, "refund a payment", exc) from None
        await self._settle(provider, answer)
        payment = await self._payments.by_public_id(public_id)
        assert payment is not None, "payments are never deleted"
        [shown] = await self._as_seen_by_admin([payment])
        return shown

    async def check(self, provider: PaymentProvider, external_id: str) -> None:
        """Ask the provider how the payment is and act on it.

        Args:
            provider: Whose payment it is.
            external_id: Its id at the provider.

        Raises:
            PaymentsUnavailableError: The provider did not answer; nothing has changed.
        """
        try:
            answer = await provider.fetch(external_id)
        except NoSuchPaymentError:
            await self._give_up(provider, external_id)
            return
        except ProviderError as exc:
            raise _unavailable(provider, "look at a payment", exc) from None
        await self._settle(provider, answer)

    async def give_up_unanswered(self) -> None:
        """End the payments whose provider has not answered in the time a payment can be paid.

        Nobody could pay them: there was nothing to show. If money does come, it is taken as late.
        """
        ended = await self._payments.expire_unanswered(datetime.now(UTC) - PAYMENT_LIFETIME)
        await self._session.commit()
        for public_id in ended:
            logger.info("Payment %s expired without an answer of its provider", public_id)

    async def _add(self, student_id: int, key: str, wanted: PaymentCreate) -> PaymentModel:
        """Write down the payment before any money can move; return the other one if the same request,
        sent twice at once, has already done it."""
        provider = self._providers.get(wanted.method)
        if provider is None:
            raise PaymentsUnavailableError("This way to pay is not available")
        package = await self._packages.get(wanted.package_id)
        if package is None or not package.is_active:
            raise PackageNotFoundError("No such package on sale")
        # one at a time for each student, or requests sent together would all pass the limit
        await self._users.hold(student_id)
        twin = await self._payments.by_key(student_id, key)
        if twin is not None:
            await self._session.commit()
            return twin
        if await self._payments.count_pending(student_id, datetime.now(UTC) - UNPAID_WINDOW) >= MAX_UNPAID:
            raise TooManyPaymentsError("Too many payments are waiting to be paid")
        payment = PaymentModel(
            student_id=student_id,
            package_id=package.id,
            lesson_kind=package.lesson_kind,
            lessons=package.lessons,
            label=package.label,
            amount_cents=package.price_cents,
            currency=package.currency,
            method=wanted.method,
            provider=provider.name,
            idempotency_key=key,
        )
        await self._payments.add(payment)
        await self._session.commit()
        logger.info("Payment %s started by user %s through %s", payment.public_id, student_id, provider.name)
        return payment

    async def _ask_provider(self, payment: PaymentModel, payer_email: str | None) -> PaymentModel:
        """Get from the provider how to pay and store it, unless the payment has moved on meanwhile."""
        provider = self._provider_named(payment.provider)
        request = PaymentRequest(
            key=str(payment.public_id),
            method=payment.method,
            amount=Money(payment.amount_cents, payment.currency),
            description=_description(payment.lesson_kind, payment.lessons),
            payer_email=payer_email,
            expires_in=PAYMENT_LIFETIME,
            return_url=f"{self._site_url}/next/account?payment={payment.public_id}",
        )
        await self._session.commit()  # ends the transaction: the network must not hold a connection
        try:
            created = await provider.create(request)
        except ProviderError as exc:
            raise _unavailable(provider, "create a payment", exc) from None
        stored = await self._payments.by_public_id(payment.public_id, lock=True)
        assert stored is not None, "payments are never deleted"
        if stored.external_id is None:
            stored.external_id = created.external_id
        if stored.external_id != created.external_id:
            logger.error(
                "Provider %s made a second payment for %s: %s",
                provider.name,
                stored.public_id,
                created.external_id,
            )
        elif stored.status == "pending":
            stored.checkout = _to_body(created.checkout).model_dump(mode="json")
        await self._session.commit()
        return stored

    async def _settle(self, provider: PaymentProvider, answer: ProviderPayment) -> None:
        """Take the provider's word on a payment: move the status and the lessons in one transaction.

        The same answer again, or an older one, changes nothing. One that does not match what the
        student agreed to pay is only logged.
        """
        public_id = _as_uuid(answer.key)
        payment = await self._payments.by_public_id(public_id, lock=True) if public_id else None
        if payment is None:
            logger.warning("Provider %s told about an unknown payment %s", provider.name, answer.external_id)
        elif not await self._matches(provider, payment, answer):
            logger.error(
                "Payment %s is not what provider %s says about %s: %s %s",
                payment.public_id,
                provider.name,
                answer.external_id,
                answer.amount.cents,
                answer.amount.currency,
            )
        else:
            payment.external_id = answer.external_id
            if answer.status in _NEXT[payment.status]:
                await self._move(payment, answer.status)
            elif (payment.status, answer.status) == ("charged_back", "paid"):
                logger.warning(
                    "Payment %s: the dispute may be won, the lessons are given back by hand",
                    payment.public_id,
                )
        await self._session.commit()

    async def _give_up(self, provider: PaymentProvider, external_id: str) -> None:
        """End a payment that waits for money at a provider that no longer has it."""
        payment = await self._payments.by_external_id(provider.name, external_id, lock=True)
        if payment is None:
            logger.warning("Provider %s has no payment %s, nor has the school", provider.name, external_id)
        elif payment.status == "pending":
            await self._move(payment, "expired")
        await self._session.commit()

    async def _matches(
        self, provider: PaymentProvider, payment: PaymentModel, answer: ProviderPayment
    ) -> bool:
        """Return whether the answer is about this payment, for this money and from its own provider."""
        if payment.external_id is None:
            # the answer to `create` was lost; the id must not be another payment's
            known = await self._payments.by_external_id(provider.name, answer.external_id) is None
        else:
            known = payment.external_id == answer.external_id
        return (
            known
            and payment.provider == provider.name
            and Money(payment.amount_cents, payment.currency) == answer.amount
        )

    async def _move(self, payment: PaymentModel, status: PaymentStatus) -> None:
        """Give the payment its new status and the balance what follows from it."""
        logger.info("Payment %s: %s -> %s", payment.public_id, payment.status, status)
        lessons = (payment.student_id, payment.id, payment.lesson_kind, payment.lessons)
        if status == "paid":
            payment.paid_at = datetime.now(UTC)
            await self._balance.add_paid(*lessons)
        elif payment.status == "paid":
            await self._balance.take_refunded(*lessons)
        payment.status = status
        payment.checkout = None

    def _provider_named(self, name: str) -> PaymentProvider:
        for provider in self._providers.values():
            if provider.name == name:
                return provider
        raise PaymentsUnavailableError("The provider of this payment is not available")

    async def _as_seen_by_admin(self, payments: list[PaymentModel]) -> list[AdminPayment]:
        students = {user.id: user for user in await self._users.get_many({p.student_id for p in payments})}
        return [
            AdminPayment(
                **PaymentSummary.model_validate(payment).model_dump(),
                id=payment.id,
                student=PersonRef.model_validate(students[payment.student_id]),
                provider=payment.provider,
            )
            for payment in payments
        ]


def _as_seen_by_student(payment: PaymentModel) -> Payment:
    checkout = None if payment.checkout is None else CHECKOUT.validate_python(payment.checkout)
    return Payment(**PaymentSummary.model_validate(payment).model_dump(), checkout=checkout)


def _to_body(checkout: Checkout) -> PixCheckoutBody | RedirectCheckoutBody:
    if isinstance(checkout, PixCheckout):
        return PixCheckoutBody.model_validate(checkout)
    return RedirectCheckoutBody.model_validate(checkout)


def _description(lesson_kind: LessonKind, lessons: int) -> str:
    """Say what is bought in Portuguese: the payer reads it at the provider, not on the school's site."""
    one, many = _LESSONS_IN_PORTUGUESE[lesson_kind]
    return f"Atlantic School: {lessons} {one if lessons == 1 else many}"


def _as_uuid(key: str) -> uuid.UUID | None:
    try:
        return uuid.UUID(key)
    except ValueError:
        return None


def _unavailable(provider: PaymentProvider, wish: str, error: ProviderError) -> PaymentsUnavailableError:
    """Log the failure without the provider's own words, which may hold the payer's data."""
    logger.warning("Provider %s failed to %s: %s", provider.name, wish, type(error).__name__)
    return PaymentsUnavailableError("The payment provider did not answer")
