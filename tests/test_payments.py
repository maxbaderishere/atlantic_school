"""Buying lessons: the packages on sale, the way of a payment to the balance, refunds and who sees what.

Everything is checked through HTTP, with two ``FakeProvider``s in the place of the real ones: one takes
Pix and cards, the other PayPal. The statuses
come to the service only from ``fetch``, so a test moves the payment at the provider and then sends
the notification.
"""

import logging
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from fastapi import FastAPI
from httpx import Response
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.db.base import Base
from app.modules.payments.dependencies import get_payment_providers
from app.modules.payments.models import LessonPackageModel, PaymentModel
from app.modules.payments.providers.base import (
    Money,
    PaymentMethod,
    PaymentStatus,
    PixCheckout,
    ProviderPayment,
    ProviderUnavailableError,
)
from app.modules.payments.watch import PaymentWatch
from app.modules.users.models import UserModel
from tests.fake_payments import SIGNATURE_HEADER, FakeProvider, notification, sign
from tests.panel import School, school  # noqa: F401  (the fixture)

STARTING_PACKAGES = [
    ("group", 1, "lessons", 6_000),
    ("group", 10, "lessons", 55_000),
    ("group", 24, "full_course", 120_000),
    ("group", 36, "python_course", 180_000),
    ("individual", 1, "lessons", 11_000),
    ("individual", 10, "lessons", 100_000),
    ("individual", 24, "full_course", 216_000),
    ("individual", 36, "python_course", 324_000),
]
"""``(lesson_kind, lessons, label, price_cents)`` of the packages on sale, in their order."""

PACKAGES = "/api/my/packages"
PAYMENTS = "/api/payments"
MINE = "/api/my/payments"
ADMIN_PACKAGES = "/api/payments/packages"
WEBHOOKS = "/api/payments/webhooks"
EMAIL = "parent.of.bob@example.com"

PACKAGE_FIELDS = {"id", "lesson_kind", "lessons", "label", "price_cents", "currency"}
SUMMARY_FIELDS = {
    "public_id",
    "status",
    "method",
    "lesson_kind",
    "lessons",
    "label",
    "amount_cents",
    "currency",
    "created_at",
    "paid_at",
}
PAYMENT_FIELDS = SUMMARY_FIELDS | {"checkout"}
ADMIN_FIELDS = SUMMARY_FIELDS | {"id", "student", "provider"}
EMPTY = {"left": 0, "low": False, "used": False}


@pytest.fixture
def provider() -> FakeProvider:
    """The provider of Pix and cards."""
    return FakeProvider()


@pytest.fixture
def paypal() -> FakeProvider:
    return FakeProvider("fakepal")


@pytest.fixture(autouse=True)
def providers(app: FastAPI, provider: FakeProvider, paypal: FakeProvider) -> None:
    offered = {"pix": provider, "card": provider, "paypal": paypal}
    app.dependency_overrides[get_payment_providers] = lambda: offered


@pytest.fixture
async def catalogue(session: AsyncSession) -> None:
    """Put ``STARTING_PACKAGES`` on sale: ``init_db`` makes the tables without the migration that does it."""
    session.add_all(
        LessonPackageModel(
            lesson_kind=lesson_kind,
            lessons=lessons,
            label=label,
            price_cents=price_cents,
            currency="BRL",
            position=position,
        )
        for position, (lesson_kind, lessons, label, price_cents) in enumerate(STARTING_PACKAGES)
    )
    await session.commit()


def new_key() -> str:
    return uuid.uuid4().hex


def no_providers() -> dict[PaymentMethod, FakeProvider]:
    """Stand for a school that takes no payments."""
    return {}


class Shop:
    """The school's lesson shop: its people and the calls they and the provider make.

    Attributes:
        school: People and their tokens.
        provider: Takes Pix and cards.
        paypal: Takes PayPal.
        admin: An admin.
        teacher: A teacher.
        bob: A student who was never credited.
        cat: Another one.
    """

    def __init__(
        self,
        school: School,
        provider: FakeProvider,
        paypal: FakeProvider,
        admin: UserModel,
        teacher: UserModel,
        bob: UserModel,
        cat: UserModel,
    ) -> None:
        self.school = school
        self.provider = provider
        self.paypal = paypal
        self.admin = admin
        self.teacher = teacher
        self.bob = bob
        self.cat = cat

    async def get(self, who: UserModel, url: str, **query: Any) -> Any:
        """GET as ``who`` and return the JSON of a successful answer."""
        response = await self.school.client.get(url, params=query, headers=self.school.headers(who))
        assert response.status_code == 200, response.text
        return response.json()

    async def package(self, lesson_kind: str = "group", lessons: int = 10) -> dict[str, Any]:
        """Return the package on sale with this kind and number of lessons."""
        listed = (await self.get(self.bob, PACKAGES))["packages"]
        return next(p for p in listed if (p["lesson_kind"], p["lessons"]) == (lesson_kind, lessons))

    async def send(self, body: dict[str, Any], key: str | None, who: UserModel | None = None) -> Response:
        """Ask for a payment as ``who`` (bob); no ``Idempotency-Key`` when ``key`` is None."""
        headers = self.school.headers(who or self.bob)
        if key is not None:
            headers["Idempotency-Key"] = key
        return await self.school.client.post(PAYMENTS, json=body, headers=headers)

    async def body(
        self, lesson_kind: str = "group", lessons: int = 10, method: PaymentMethod = "pix"
    ) -> dict[str, Any]:
        """Return the body that buys a package."""
        package_id = (await self.package(lesson_kind, lessons))["id"]
        return {"package_id": package_id, "method": method, "payer_email": EMAIL}

    async def buy(
        self,
        lesson_kind: str = "group",
        lessons: int = 10,
        who: UserModel | None = None,
        key: str | None = None,
        method: PaymentMethod = "pix",
    ) -> dict[str, Any]:
        """Start buying a package and return the payment."""
        response = await self.send(await self.body(lesson_kind, lessons, method), key or new_key(), who)
        assert response.status_code == 200, response.text
        return response.json()

    def of(self, payment: dict[str, Any]) -> FakeProvider:
        """Return the provider the payment went to."""
        return self.paypal if payment["method"] == "paypal" else self.provider

    def external_id(self, payment: dict[str, Any]) -> str:
        return self.of(payment).external_id_of(payment["public_id"])

    async def deliver(self, headers: dict[str, str], body: bytes, provider: str = "fake") -> Response:
        """Deliver a notification to the address of a provider, without a sign-in."""
        return await self.school.client.post(f"{WEBHOOKS}/{provider}", content=body, headers=headers)

    async def notify(self, payment: dict[str, Any]) -> Response:
        """Deliver a signed notification about the payment."""
        name = self.of(payment).name
        return await self.deliver(*notification(self.external_id(payment), name), name)

    async def happens(self, payment: dict[str, Any], status: PaymentStatus) -> None:
        """Move the payment at the provider and notify the school, which takes the notification."""
        self.of(payment).become(self.external_id(payment), status)
        response = await self.notify(payment)
        assert response.status_code == 200, response.text

    async def show(self, payment: dict[str, Any], who: UserModel | None = None) -> dict[str, Any]:
        """Return the payment as its student sees it now."""
        return await self.get(who or self.bob, f"{PAYMENTS}/{payment['public_id']}")

    async def balance(self, who: UserModel | None = None) -> dict[str, Any]:
        return await self.get(who or self.bob, "/api/my/balance")

    async def left(self, who: UserModel | None = None) -> tuple[int, int]:
        """Return how many group and individual lessons the student has left."""
        balance = await self.balance(who)
        return balance["group"]["left"], balance["individual"]["left"]

    async def ledger(self, who: UserModel | None = None) -> list[tuple[str, str, int]]:
        """Return ``(kind, lesson_kind, amount)`` of the student's rows, oldest first."""
        rows = await self.get(who or self.bob, "/api/my/balance/history")
        return [(row["kind"], row["lesson_kind"], row["amount"]) for row in reversed(rows)]

    async def refund(self, payment: dict[str, Any]) -> Response:
        """Refund the payment as the admin."""
        url = f"{PAYMENTS}/{payment['public_id']}/refund"
        return await self.school.post(self.admin, url)

    async def change_package(self, package_id: int, **fields: Any) -> Response:
        """Change a package as the admin."""
        return await self.school.patch(self.admin, f"{ADMIN_PACKAGES}/{package_id}", fields)

    async def age(self, payment: dict[str, Any], by: timedelta) -> None:
        """Make the payment older."""
        ours = PaymentModel.public_id == uuid.UUID(payment["public_id"])
        await self.school.session.execute(
            update(PaymentModel).where(ours).values(created_at=datetime.now(UTC) - by)
        )
        await self.school.session.commit()

    async def stored(self) -> str:
        """Return every row of every table as one text."""
        rows: list[str] = []
        for table in Base.metadata.sorted_tables:
            rows.extend(str(tuple(row)) for row in await self.school.session.execute(select(table)))
        return "\n".join(rows)


@pytest.fixture
async def shop(school: School, provider: FakeProvider, paypal: FakeProvider, catalogue: None) -> Shop:
    admin = await school.person("boss", "admin")
    teacher = await school.person("anna", "teacher", nick="Annie")
    bob = await school.person("bob")
    cat = await school.person("cat")
    return Shop(school, provider, paypal, admin, teacher, bob, cat)


def refusal(response: Response) -> tuple[int, str | None]:
    """Return the status of an error answer and its ``data.code``."""
    data = response.json().get("data") or {}
    return response.status_code, data.get("code")


# --- The packages on sale ---


async def test_the_student_sees_the_packages_on_sale_in_their_order(shop: Shop) -> None:
    answer = await shop.get(shop.bob, PACKAGES)

    assert set(answer) == {"methods", "packages"}
    assert answer["methods"] == ["pix", "card", "paypal"]
    assert [set(p) for p in answer["packages"]] == [PACKAGE_FIELDS] * len(STARTING_PACKAGES)
    assert [
        (p["lesson_kind"], p["lessons"], p["label"], p["price_cents"]) for p in answer["packages"]
    ] == STARTING_PACKAGES
    assert {p["currency"] for p in answer["packages"]} == {"BRL"}
    assert len({p["id"] for p in answer["packages"]}) == len(STARTING_PACKAGES)


async def test_the_admin_sees_every_package_and_whether_it_is_on_sale(shop: Shop) -> None:
    listed = await shop.get(shop.admin, ADMIN_PACKAGES)

    assert [set(p) for p in listed] == [PACKAGE_FIELDS | {"is_active"}] * len(STARTING_PACKAGES)
    assert all(p["is_active"] for p in listed)


# --- Buying ---


async def test_buying_a_package_gives_a_pending_payment_with_a_pix_code(shop: Shop) -> None:
    payment = await shop.buy("group", 10)

    assert set(payment) == PAYMENT_FIELDS
    assert (payment["status"], payment["paid_at"]) == ("pending", None)
    assert (payment["lesson_kind"], payment["lessons"], payment["label"]) == ("group", 10, "lessons")
    assert (payment["amount_cents"], payment["currency"]) == (55_000, "BRL")
    [request] = shop.provider.created
    assert payment["method"] == "pix"
    assert (request.key, request.amount) == (payment["public_id"], Money(55_000, "BRL"))
    assert request.payer_email == EMAIL
    assert request.description
    assert request.expires_in > timedelta(0)
    made = shop.provider.checkouts[shop.external_id(payment)]
    assert isinstance(made, PixCheckout)
    checkout = payment["checkout"]
    assert set(checkout) == {"kind", "copy_paste", "expires_at"}
    assert (checkout["kind"], checkout["copy_paste"]) == ("pix", made.copy_paste)
    assert datetime.fromisoformat(checkout["expires_at"]) == made.expires_at
    assert (await shop.balance())["tracked"] is False


@pytest.mark.parametrize("method", ["card", "paypal"])
async def test_a_card_or_paypal_payment_is_paid_on_the_providers_page(
    shop: Shop, method: PaymentMethod
) -> None:
    payment = await shop.buy(method=method)

    url = f"https://fake.test/pay/{shop.external_id(payment)}"
    assert (payment["method"], payment["status"]) == (method, "pending")
    assert payment["checkout"] == {"kind": "redirect", "url": url}
    assert (await shop.show(payment))["checkout"] == payment["checkout"]
    [request] = shop.of(payment).created
    assert request.return_url.startswith(("http://", "https://"))


@pytest.mark.parametrize("method", ["pix", "card", "paypal"])
async def test_a_payment_goes_to_the_provider_of_its_method_and_keeps_the_method(
    shop: Shop, method: PaymentMethod
) -> None:
    payment = await shop.buy(method=method)

    chosen = shop.of(payment)
    other = shop.paypal if chosen is shop.provider else shop.provider
    assert [(r.key, r.method) for r in chosen.created] == [(payment["public_id"], method)]
    assert other.created == []
    assert payment["method"] == method
    assert (await shop.show(payment))["method"] == method
    assert [p["method"] for p in await shop.get(shop.bob, MINE)] == [method]


async def test_only_the_methods_that_are_on_are_offered(
    shop: Shop, app: FastAPI, paypal: FakeProvider
) -> None:
    app.dependency_overrides[get_payment_providers] = lambda: {"paypal": paypal}

    answer = await shop.get(shop.bob, PACKAGES)

    assert answer["methods"] == ["paypal"]
    assert len(answer["packages"]) == len(STARTING_PACKAGES)


async def test_a_method_that_is_not_on_cannot_be_paid_with(
    shop: Shop, app: FastAPI, provider: FakeProvider
) -> None:
    body = await shop.body(method="paypal")
    app.dependency_overrides[get_payment_providers] = lambda: {"pix": provider}

    response = await shop.send(body, new_key())

    assert refusal(response) == (503, "payments_unavailable")
    assert (shop.provider.created, shop.paypal.created) == ([], [])


@pytest.mark.parametrize("method", ["pix", "card"])
@pytest.mark.parametrize("without", ["missing", "null"])
async def test_pix_and_cards_need_the_payers_address(shop: Shop, method: PaymentMethod, without: str) -> None:
    body = await shop.body(method=method)
    if without == "missing":
        del body["payer_email"]
    else:
        body["payer_email"] = None

    response = await shop.send(body, new_key())

    assert response.status_code == 422, response.text
    assert shop.provider.created == []


@pytest.mark.parametrize("without", ["missing", "null"])
async def test_paypal_needs_no_address(shop: Shop, without: str) -> None:
    body = await shop.body(method="paypal")
    if without == "missing":
        del body["payer_email"]
    else:
        body["payer_email"] = None

    response = await shop.send(body, new_key())

    assert response.status_code == 200, response.text
    [request] = shop.of(response.json()).created
    assert request.payer_email is None


# --- Paying ---


@pytest.mark.parametrize(("lesson_kind", "left"), [("group", (10, 0)), ("individual", (0, 10))])
async def test_a_paid_package_adds_its_lessons_to_the_balance_of_its_kind(
    shop: Shop, lesson_kind: str, left: tuple[int, int]
) -> None:
    payment = await shop.buy(lesson_kind, 10)

    await shop.happens(payment, "paid")

    assert await shop.left() == left
    assert await shop.ledger() == [("purchase", lesson_kind, 10)]
    paid = await shop.show(payment)
    assert (paid["status"], paid["checkout"]) == ("paid", None)
    assert paid["paid_at"] is not None


@pytest.mark.parametrize("method", ["pix", "card", "paypal"])
async def test_a_notification_at_the_address_of_its_provider_adds_the_lessons(
    shop: Shop, method: PaymentMethod
) -> None:
    payment = await shop.buy(method=method)
    chosen = shop.of(payment)
    other = shop.paypal if chosen is shop.provider else shop.provider

    await shop.happens(payment, "paid")

    assert chosen.fetched == [shop.external_id(payment)]
    assert other.fetched == []
    assert await shop.ledger() == [("purchase", "group", 10)]


async def test_another_providers_payment_with_the_same_key_adds_nothing(
    shop: Shop, caplog: pytest.LogCaptureFixture
) -> None:
    payment = await shop.buy()
    external_id = shop.paypal.add_foreign_payment(
        payment["public_id"], cents=55_000, external_id=shop.external_id(payment)
    )

    with caplog.at_level("INFO"):
        await shop.deliver(*notification(external_id, "fakepal"), "fakepal")

    assert shop.paypal.fetched == [external_id]
    assert any(r.levelno == logging.ERROR and r.name.startswith("app") for r in caplog.records)
    assert (await shop.show(payment))["status"] == "pending"
    assert (await shop.balance())["tracked"] is False


async def test_a_provider_that_cannot_check_a_signature_now_is_asked_to_repeat(shop: Shop) -> None:
    payment = await shop.buy(method="paypal")
    shop.paypal.become(shop.external_id(payment), "paid")
    shop.paypal.break_down("webhook")

    failed = await shop.notify(payment)

    assert failed.status_code == 503, failed.text
    assert shop.paypal.fetched == []
    assert (await shop.show(payment))["status"] == "pending"

    repeated = await shop.notify(payment)

    assert repeated.status_code == 200, repeated.text
    assert await shop.ledger() == [("purchase", "group", 10)]


async def test_the_first_purchase_starts_counting_the_lessons_of_a_student(shop: Shop) -> None:
    payment = await shop.buy("group", 1)
    assert await shop.balance() == {"tracked": False, "group": EMPTY, "individual": EMPTY}

    await shop.happens(payment, "paid")

    assert await shop.balance() == {
        "tracked": True,
        "group": {"left": 1, "low": True, "used": True},
        "individual": EMPTY,
    }
    assert (await shop.balance(shop.cat))["tracked"] is False


async def test_the_same_notification_three_times_adds_the_lessons_once(shop: Shop) -> None:
    payment = await shop.buy()
    shop.provider.become(shop.external_id(payment), "paid")

    answers = [await shop.notify(payment) for _ in range(3)]

    assert [answer.status_code for answer in answers] == [200, 200, 200]
    assert await shop.ledger() == [("purchase", "group", 10)]


@pytest.mark.parametrize("late", ["failed", "expired", "cancelled"])
async def test_money_that_comes_late_still_adds_the_lessons(shop: Shop, late: PaymentStatus) -> None:
    payment = await shop.buy()
    await shop.happens(payment, late)
    assert (await shop.show(payment))["status"] == late

    await shop.happens(payment, "paid")

    assert (await shop.show(payment))["status"] == "paid"
    assert await shop.ledger() == [("purchase", "group", 10)]


@pytest.mark.parametrize("late", ["pending", "failed", "expired", "cancelled"])
async def test_a_late_answer_does_not_take_a_paid_payment_back(shop: Shop, late: PaymentStatus) -> None:
    payment = await shop.buy()
    await shop.happens(payment, "paid")

    await shop.happens(payment, late)

    shown = await shop.show(payment)
    assert (shown["status"], shown["checkout"]) == ("paid", None)
    assert await shop.ledger() == [("purchase", "group", 10)]


@pytest.mark.parametrize("returned", ["refunded", "charged_back"])
async def test_a_returned_payment_is_not_paid_again(shop: Shop, returned: PaymentStatus) -> None:
    payment = await shop.buy()
    await shop.happens(payment, "paid")
    await shop.happens(payment, returned)

    await shop.happens(payment, "paid")

    assert (await shop.show(payment))["status"] == returned
    assert await shop.ledger() == [("purchase", "group", 10), ("refund", "group", -10)]


async def test_a_won_dispute_is_told_to_the_admin(shop: Shop, caplog: pytest.LogCaptureFixture) -> None:
    """The lessons do not come back by themselves: the admin gives them by hand."""
    payment = await shop.buy()
    await shop.happens(payment, "paid")
    await shop.happens(payment, "charged_back")
    caplog.clear()

    await shop.happens(payment, "paid")

    [warning] = [record for record in caplog.records if record.levelname == "WARNING"]
    assert payment["public_id"] in warning.getMessage()


@pytest.mark.parametrize("status", ["paid", "failed", "expired", "cancelled", "refunded", "charged_back"])
async def test_a_payment_that_is_not_waiting_has_no_checkout_anywhere(
    shop: Shop, status: PaymentStatus
) -> None:
    payment = await shop.buy()
    code = payment["checkout"]["copy_paste"]
    assert code in await shop.stored()  # kept while the payment waits

    await shop.happens(payment, status)

    shown = await shop.show(payment)
    [listed] = await shop.get(shop.bob, MINE)
    assert (shown["status"], shown["checkout"]) == (status, None)
    assert (listed["status"], listed["checkout"]) == (status, None)
    assert code not in await shop.stored()


async def test_looking_at_a_payment_does_not_ask_the_provider(shop: Shop) -> None:
    payment = await shop.buy()
    shop.provider.become(shop.external_id(payment), "paid")

    shown = await shop.show(payment)
    await shop.get(shop.bob, MINE)

    assert shown["status"] == "pending"
    assert shown["checkout"] == payment["checkout"]
    assert shop.provider.fetched == []


# --- The idempotency key ---


async def test_the_same_key_again_gives_the_same_payment(shop: Shop) -> None:
    key = new_key()
    first = await shop.buy(key=key)

    again = await shop.buy(key=key)

    assert again == first
    assert len(shop.provider.created) == 1
    assert len(await shop.get(shop.bob, MINE)) == 1


async def test_the_key_of_a_paid_payment_does_not_start_another_one(shop: Shop) -> None:
    key = new_key()
    payment = await shop.buy(key=key)
    await shop.happens(payment, "paid")

    again = await shop.buy(key=key)

    assert (again["public_id"], again["status"], again["checkout"]) == (payment["public_id"], "paid", None)
    assert len(shop.provider.created) == 1
    assert await shop.left() == (10, 0)


async def test_the_same_key_for_another_package_is_refused(shop: Shop) -> None:
    key = new_key()
    first = await shop.buy("group", 10, key=key)

    response = await shop.send(await shop.body("group", 1), key)

    assert refusal(response) == (409, "payment_key_reused")
    assert len(shop.provider.created) == 1
    assert [p["public_id"] for p in await shop.get(shop.bob, MINE)] == [first["public_id"]]


@pytest.mark.parametrize("method", ["card", "paypal"])
async def test_the_same_key_for_another_method_is_refused(shop: Shop, method: PaymentMethod) -> None:
    key = new_key()
    first = await shop.buy(key=key)

    response = await shop.send(await shop.body(method=method), key)

    assert refusal(response) == (409, "payment_key_reused")
    assert len(shop.provider.created) + len(shop.paypal.created) == 1
    assert [p["public_id"] for p in await shop.get(shop.bob, MINE)] == [first["public_id"]]


async def test_two_students_may_use_the_same_key(shop: Shop) -> None:
    key = new_key()
    first = await shop.buy(key=key)

    second = await shop.buy(key=key, who=shop.cat)

    assert second["public_id"] != first["public_id"]
    assert len(shop.provider.payments) == 2


@pytest.mark.parametrize("key", ["a" * 8, "a" * 64, "Ab3_-xyZ"])
async def test_a_key_of_an_allowed_shape_is_taken(shop: Shop, key: str) -> None:
    response = await shop.send(await shop.body(), key)

    assert response.status_code == 200, response.text


@pytest.mark.parametrize(
    "key",
    [None, "", "a" * 7, "a" * 65, "with space", "with.a.dot", "slash/slash"],
    ids=["missing", "empty", "short", "long", "space", "dot", "slash"],
)
async def test_a_missing_or_wrong_key_is_refused(shop: Shop, key: str | None) -> None:
    response = await shop.send(await shop.body(), key)

    assert response.status_code == 422, response.text
    assert shop.provider.created == []


@pytest.mark.parametrize(
    "change",
    [
        {"amount": 1},
        {"amount_cents": 1},
        {"price_cents": 1},
        {"payer_email": ""},
        {"payer_email": "not-an-email"},
        {"payer_email": "parent@"},
        {"payer_email": "@example.com"},
        {"payer_email": "two words@example.com"},
        {"payer_email": None},
        {"package_id": None},
        {"method": "boleto"},
        {"method": ""},
        {"method": None},
    ],
)
async def test_a_wrong_body_is_refused_and_nothing_is_started(shop: Shop, change: dict[str, Any]) -> None:
    body = await shop.body() | change

    response = await shop.send(body, new_key())

    assert response.status_code == 422, response.text
    assert (shop.provider.created, shop.paypal.created) == ([], [])
    assert await shop.get(shop.bob, MINE) == []


# --- The provider does not answer ---


@pytest.mark.parametrize("answer_lost", [False, True], ids=["not-created", "answer-lost"])
async def test_the_same_key_continues_a_payment_the_provider_did_not_answer_about(
    shop: Shop, answer_lost: bool
) -> None:
    body = await shop.body()
    key = new_key()
    shop.provider.break_down("create", after_effect=answer_lost)

    failed = await shop.send(body, key)

    assert refusal(failed) == (503, "payments_unavailable")

    retried = await shop.send(body, key)

    assert retried.status_code == 200, retried.text
    payment = retried.json()
    assert (payment["status"], payment["checkout"]["kind"]) == ("pending", "pix")
    assert [r.key for r in shop.provider.created] == [payment["public_id"]] * 2
    assert len(shop.provider.payments) == 1
    assert [p["public_id"] for p in await shop.get(shop.bob, MINE)] == [payment["public_id"]]


async def test_a_notification_the_provider_cannot_back_up_is_asked_for_again(shop: Shop) -> None:
    payment = await shop.buy()
    shop.provider.become(shop.external_id(payment), "paid")
    shop.provider.break_down("fetch")

    failed = await shop.notify(payment)

    assert failed.status_code == 503, failed.text
    assert (await shop.show(payment))["status"] == "pending"
    assert (await shop.balance())["tracked"] is False

    repeated = await shop.notify(payment)

    assert repeated.status_code == 200, repeated.text
    assert await shop.ledger() == [("purchase", "group", 10)]


# --- What a notification is not believed about ---


@pytest.mark.parametrize("change", [{"cents": 100}, {"currency": "USD"}], ids=["amount", "currency"])
async def test_another_amount_or_currency_adds_nothing_and_is_logged(
    shop: Shop, caplog: pytest.LogCaptureFixture, change: dict[str, Any]
) -> None:
    payment = await shop.buy()
    shop.provider.tamper(shop.external_id(payment), **change)
    shop.provider.become(shop.external_id(payment), "paid")

    with caplog.at_level("INFO"):
        await shop.notify(payment)

    assert shop.provider.fetched == [shop.external_id(payment)]
    assert any(r.levelno == logging.ERROR and r.name.startswith("app") for r in caplog.records)
    assert (await shop.show(payment))["status"] == "pending"
    assert (await shop.balance())["tracked"] is False


async def test_the_key_of_another_payment_adds_nothing_and_is_logged(
    shop: Shop, caplog: pytest.LogCaptureFixture
) -> None:
    payment = await shop.buy()
    other = await shop.buy(who=shop.cat)
    shop.provider.tamper(shop.external_id(payment), key=other["public_id"])
    shop.provider.become(shop.external_id(payment), "paid")

    with caplog.at_level("INFO"):
        await shop.notify(payment)

    assert shop.provider.fetched == [shop.external_id(payment)]
    assert any(r.levelno == logging.ERROR and r.name.startswith("app") for r in caplog.records)
    assert (await shop.show(payment))["status"] == "pending"
    assert (await shop.show(other, shop.cat))["status"] == "pending"
    assert (await shop.balance())["tracked"] is False
    assert (await shop.balance(shop.cat))["tracked"] is False


@pytest.mark.parametrize("forgery", ["no-signature", "wrong-signature", "changed-body"])
async def test_a_notification_that_is_not_signed_is_refused_without_asking_the_provider(
    shop: Shop, forgery: str
) -> None:
    payment = await shop.buy()
    shop.provider.become(shop.external_id(payment), "paid")
    headers, body = notification(shop.external_id(payment))
    if forgery == "no-signature":
        del headers[SIGNATURE_HEADER]
    elif forgery == "wrong-signature":
        headers[SIGNATURE_HEADER] = sign(b"something else")
    else:
        body += b" "

    response = await shop.deliver(headers, body)

    assert refusal(response)[0] == 401
    assert response.json()["data"] == {"code": "bad_signature"}
    assert shop.provider.fetched == []
    assert (await shop.show(payment))["status"] == "pending"


async def test_an_event_that_is_not_about_a_payment_is_taken_without_asking_the_provider(shop: Shop) -> None:
    response = await shop.deliver(*notification(None))

    assert response.status_code == 200, response.text
    assert shop.provider.fetched == []


async def test_a_payment_the_school_does_not_know_is_taken_and_logged(
    shop: Shop, caplog: pytest.LogCaptureFixture
) -> None:
    external_id = shop.provider.add_foreign_payment(key=str(uuid.uuid4()))

    with caplog.at_level("INFO"):
        response = await shop.deliver(*notification(external_id))

    assert response.status_code == 200, response.text
    assert shop.provider.fetched == [external_id]
    assert any(r.levelno == logging.WARNING and r.name.startswith("app") for r in caplog.records)


async def test_a_huge_notification_is_refused_unread(shop: Shop) -> None:
    """Anybody can send to the address, and a provider's notification is a few kilobytes."""
    _, body = notification(None)
    body += b" " * 1_000_000

    response = await shop.deliver({SIGNATURE_HEADER: sign(body)}, body)

    assert response.status_code == 401
    assert response.json()["data"]["code"] == "bad_signature"


async def test_a_notification_for_a_provider_that_is_not_on_is_not_found(shop: Shop) -> None:
    headers, body = notification(None)
    accepted = await shop.deliver(headers, body)
    assert accepted.status_code == 200, accepted.text

    response = await shop.deliver(headers, body, "mercadopago")

    assert response.status_code == 404, response.text
    assert shop.provider.fetched == []


# --- Refunds ---


async def test_the_admin_refunds_a_paid_payment_and_its_lessons_are_taken_back(shop: Shop) -> None:
    payment = await shop.buy()
    await shop.happens(payment, "paid")

    response = await shop.refund(payment)

    assert response.status_code == 200, response.text
    refunded = response.json()
    assert set(refunded) == ADMIN_FIELDS
    assert (refunded["public_id"], refunded["status"]) == (payment["public_id"], "refunded")
    assert [external_id for external_id, _ in shop.provider.refunds] == [shop.external_id(payment)]
    assert await shop.left() == (0, 0)
    assert await shop.ledger() == [("purchase", "group", 10), ("refund", "group", -10)]


async def test_a_second_refund_is_refused_and_takes_nothing_more(shop: Shop) -> None:
    payment = await shop.buy()
    await shop.happens(payment, "paid")
    first = await shop.refund(payment)
    assert first.status_code == 200, first.text

    second = await shop.refund(payment)

    assert refusal(second) == (409, "payment_not_paid")
    assert len(shop.provider.refunds) == 1
    assert await shop.ledger() == [("purchase", "group", 10), ("refund", "group", -10)]


async def test_the_notification_about_the_admins_refund_takes_nothing_more(shop: Shop) -> None:
    payment = await shop.buy()
    await shop.happens(payment, "paid")
    first = await shop.refund(payment)
    assert first.status_code == 200, first.text

    for _ in range(2):
        response = await shop.notify(payment)
        assert response.status_code == 200, response.text

    assert await shop.ledger() == [("purchase", "group", 10), ("refund", "group", -10)]


@pytest.mark.parametrize("answer_lost", [False, True], ids=["not-refunded", "answer-lost"])
async def test_a_refund_the_provider_did_not_answer_about_can_be_repeated(
    shop: Shop, answer_lost: bool
) -> None:
    payment = await shop.buy()
    await shop.happens(payment, "paid")
    shop.provider.break_down("refund", after_effect=answer_lost)

    failed = await shop.refund(payment)

    assert refusal(failed) == (503, "payments_unavailable")
    assert (await shop.show(payment))["status"] == "paid"
    assert await shop.left() == (10, 0)

    retried = await shop.refund(payment)

    assert retried.status_code == 200, retried.text
    assert retried.json()["status"] == "refunded"
    assert len(shop.provider.refunds) == 2
    assert len({key for _, key in shop.provider.refunds}) == 1
    assert await shop.ledger() == [("purchase", "group", 10), ("refund", "group", -10)]


@pytest.mark.parametrize("status", ["pending", "expired"])
async def test_a_payment_that_is_not_paid_cannot_be_refunded(shop: Shop, status: PaymentStatus) -> None:
    payment = await shop.buy()
    await shop.happens(payment, status)

    response = await shop.refund(payment)

    assert refusal(response) == (409, "payment_not_paid")
    assert shop.provider.refunds == []
    assert (await shop.show(payment))["status"] == status


async def test_a_payment_that_does_not_exist_cannot_be_refunded(shop: Shop) -> None:
    response = await shop.refund({"public_id": str(uuid.uuid4())})

    assert refusal(response) == (404, "payment_not_found")
    assert shop.provider.refunds == []


async def test_a_refund_after_lessons_were_used_leaves_a_debt(shop: Shop) -> None:
    payment = await shop.buy()
    await shop.happens(payment, "paid")
    used = await shop.school.post(
        shop.admin,
        f"/api/people/{shop.bob.id}/balance",
        {"lesson_kind": "group", "amount": -3, "comment": "Three lessons held"},
    )
    assert used.status_code == 200, used.text

    response = await shop.refund(payment)

    assert response.status_code == 200, response.text
    assert await shop.left() == (-3, 0)


@pytest.mark.parametrize("returned", ["refunded", "charged_back"])
async def test_money_returned_at_the_provider_takes_the_lessons_back_once(
    shop: Shop, returned: PaymentStatus
) -> None:
    payment = await shop.buy("individual", 10)
    await shop.happens(payment, "paid")

    await shop.happens(payment, returned)
    await shop.happens(payment, returned)

    assert (await shop.show(payment))["status"] == returned
    assert await shop.left() == (0, 0)
    assert await shop.ledger() == [("purchase", "individual", 10), ("refund", "individual", -10)]


@pytest.mark.parametrize("returned", ["refunded", "charged_back"])
async def test_money_returned_before_the_school_saw_it_paid_leaves_the_balance_alone(
    shop: Shop, returned: PaymentStatus
) -> None:
    payment = await shop.buy()

    await shop.happens(payment, returned)

    assert (await shop.show(payment))["status"] == returned
    assert await shop.ledger() == []
    assert (await shop.balance())["tracked"] is False


# --- The packages the admin changes ---


async def test_a_package_taken_off_sale_is_not_listed_and_cannot_be_bought(shop: Shop) -> None:
    body = await shop.body("group", 10)

    changed = await shop.change_package(body["package_id"], is_active=False)

    assert changed.status_code == 200, changed.text
    assert (changed.json()["is_active"], changed.json()["price_cents"]) == (False, 55_000)
    on_sale = (await shop.get(shop.bob, PACKAGES))["packages"]
    assert body["package_id"] not in [p["id"] for p in on_sale]
    assert len(on_sale) == len(STARTING_PACKAGES) - 1
    every = {p["id"]: p["is_active"] for p in await shop.get(shop.admin, ADMIN_PACKAGES)}
    assert len(every) == len(STARTING_PACKAGES)
    assert every[body["package_id"]] is False
    response = await shop.send(body, new_key())
    assert refusal(response) == (404, "package_not_found")
    assert shop.provider.created == []


async def test_a_package_that_does_not_exist_cannot_be_bought(shop: Shop) -> None:
    response = await shop.send({"package_id": 999_999, "method": "pix", "payer_email": EMAIL}, new_key())

    assert refusal(response) == (404, "package_not_found")
    assert shop.provider.created == []


async def test_a_package_that_does_not_exist_cannot_be_changed(shop: Shop) -> None:
    response = await shop.change_package(999_999, price_cents=500)

    assert refusal(response) == (404, "package_not_found")


async def test_a_new_price_is_for_new_payments_only(shop: Shop) -> None:
    old = await shop.buy("group", 10)

    changed = await shop.change_package((await shop.package("group", 10))["id"], price_cents=70_000)
    new = await shop.buy("group", 10, who=shop.cat)

    assert changed.status_code == 200, changed.text
    assert (await shop.package("group", 10))["price_cents"] == 70_000
    assert ((await shop.show(old))["amount_cents"], new["amount_cents"]) == (55_000, 70_000)
    assert [r.amount.cents for r in shop.provider.created] == [55_000, 70_000]
    await shop.happens(old, "paid")
    await shop.happens(new, "paid")
    assert await shop.left() == (10, 0)
    assert await shop.left(shop.cat) == (10, 0)


async def test_a_retried_payment_keeps_the_price_it_was_started_with(shop: Shop) -> None:
    body = await shop.body("group", 10)
    key = new_key()
    shop.provider.break_down("create")
    failed = await shop.send(body, key)
    assert failed.status_code == 503, failed.text
    changed = await shop.change_package(body["package_id"], price_cents=70_000)
    assert changed.status_code == 200, changed.text

    retried = await shop.send(body, key)

    assert retried.status_code == 200, retried.text
    assert retried.json()["amount_cents"] == 55_000
    assert shop.provider.created[-1].amount == Money(55_000)


@pytest.mark.parametrize(
    ("price", "status"),
    [(99, 422), (100, 200), (1_000_000, 200), (1_000_001, 422), (550.5, 422), (-100, 422)],
)
async def test_a_price_is_a_whole_number_of_cents_within_its_bounds(
    shop: Shop, price: float, status: int
) -> None:
    package_id = (await shop.package("group", 10))["id"]

    response = await shop.change_package(package_id, price_cents=price)

    assert response.status_code == status, response.text
    expected = price if status == 200 else 55_000
    assert (await shop.package("group", 10))["price_cents"] == expected


async def test_only_the_price_and_the_sale_of_a_package_change(shop: Shop) -> None:
    before = await shop.get(shop.admin, ADMIN_PACKAGES)

    await shop.change_package(before[0]["id"], lessons=99, lesson_kind="individual", label="full_course")

    assert await shop.get(shop.admin, ADMIN_PACKAGES) == before


# --- Payments switched off ---


async def test_without_a_provider_nothing_is_on_sale(shop: Shop, app: FastAPI) -> None:
    app.dependency_overrides[get_payment_providers] = no_providers

    assert await shop.get(shop.bob, PACKAGES) == {"methods": [], "packages": []}
    assert (await shop.balance())["tracked"] is False


async def test_without_a_provider_nothing_can_be_bought(shop: Shop, app: FastAPI) -> None:
    body = await shop.body()
    app.dependency_overrides[get_payment_providers] = no_providers

    response = await shop.send(body, new_key())

    assert refusal(response) == (503, "payments_unavailable")
    assert shop.provider.created == []


async def test_without_a_provider_no_notification_is_taken(shop: Shop, app: FastAPI) -> None:
    headers, body = notification(None)
    accepted = await shop.deliver(headers, body)
    assert accepted.status_code == 200, accepted.text
    app.dependency_overrides[get_payment_providers] = no_providers

    response = await shop.deliver(headers, body)

    assert response.status_code == 404, response.text


# --- Too many unpaid payments ---


async def test_a_sixth_unpaid_payment_is_refused(shop: Shop) -> None:
    for _ in range(5):
        await shop.buy()

    response = await shop.send(await shop.body(), new_key())

    assert refusal(response) == (409, "too_many_payments")
    assert len(shop.provider.created) == 5
    assert len(await shop.get(shop.bob, MINE)) == 5
    await shop.buy(who=shop.cat)  # the limit is each student's own


async def test_at_the_limit_an_earlier_payment_can_still_be_continued(shop: Shop) -> None:
    key = new_key()
    first = await shop.buy(key=key)
    for _ in range(4):
        await shop.buy()

    again = await shop.buy(key=key)

    assert again == first


async def test_paid_payments_do_not_count_against_the_limit(shop: Shop) -> None:
    for _ in range(6):
        await shop.happens(await shop.buy("group", 1), "paid")

    assert await shop.left() == (6, 0)


async def test_a_payment_left_unpaid_an_hour_ago_does_not_count_against_the_limit(shop: Shop) -> None:
    left = await shop.buy()
    for _ in range(4):
        await shop.buy()
    await shop.age(left, timedelta(minutes=61))

    await shop.buy()

    refused = await shop.send(await shop.body(), new_key())
    assert refusal(refused) == (409, "too_many_payments")


# --- Who may do what ---


@pytest.mark.parametrize("who", ["teacher", "admin"])
@pytest.mark.parametrize(
    ("method", "url"),
    [("GET", PACKAGES), ("POST", PAYMENTS), ("GET", MINE), ("GET", f"{PAYMENTS}/{uuid.UUID(int=1)}")],
    ids=["packages", "buy", "my-payments", "one-payment"],
)
async def test_only_a_student_buys_lessons(shop: Shop, who: str, method: str, url: str) -> None:
    body = {"package_id": 1, "method": "pix", "payer_email": EMAIL} if method == "POST" else None
    headers = shop.school.headers(getattr(shop, who)) | {"Idempotency-Key": new_key()}

    response = await shop.school.client.request(method, url, json=body, headers=headers)

    assert refusal(response) == (409, "wrong_role")
    assert shop.provider.created == []


ADMIN_ENDPOINTS = [
    ("GET", ADMIN_PACKAGES, None),
    ("PATCH", f"{ADMIN_PACKAGES}/1", {"price_cents": 100}),
    ("GET", PAYMENTS, None),
    ("POST", f"{PAYMENTS}/{uuid.UUID(int=1)}/refund", None),
]


@pytest.mark.parametrize("who", ["bob", "teacher"])
@pytest.mark.parametrize(
    ("method", "url", "body"), ADMIN_ENDPOINTS, ids=["packages", "price", "list", "refund"]
)
async def test_only_the_admin_reaches_the_admins_side_of_payments(
    shop: Shop, who: str, method: str, url: str, body: dict[str, Any] | None
) -> None:
    headers = shop.school.headers(getattr(shop, who))

    response = await shop.school.client.request(method, url, json=body, headers=headers)

    assert response.status_code == 403, response.text
    assert shop.provider.refunds == []


@pytest.mark.parametrize(
    ("method", "url"),
    [
        ("GET", PACKAGES),
        ("POST", PAYMENTS),
        ("GET", MINE),
        ("GET", f"{PAYMENTS}/{uuid.UUID(int=1)}"),
        *[(method, url) for method, url, _ in ADMIN_ENDPOINTS],
    ],
)
async def test_a_guest_does_not_reach_payments(shop: Shop, method: str, url: str) -> None:
    response = await shop.school.client.request(method, url, json={}, headers={"Idempotency-Key": new_key()})

    assert response.status_code == 401, response.text


async def test_another_students_payment_looks_like_one_that_does_not_exist(shop: Shop) -> None:
    payment = await shop.buy()
    assert (await shop.show(payment))["public_id"] == payment["public_id"]
    headers = shop.school.headers(shop.cat)

    foreign = await shop.school.client.get(f"{PAYMENTS}/{payment['public_id']}", headers=headers)
    missing = await shop.school.client.get(f"{PAYMENTS}/{uuid.uuid4()}", headers=headers)

    assert refusal(foreign) == (404, "payment_not_found")
    assert (missing.status_code, missing.json()) == (foreign.status_code, foreign.json())


# --- The payer's address ---


async def test_the_payers_address_is_in_no_answer_and_no_log_line(
    shop: Shop, caplog: pytest.LogCaptureFixture
) -> None:
    body = await shop.body()
    key = new_key()
    answers: list[Response] = []

    with caplog.at_level("DEBUG"):
        shop.provider.break_down("create", after_effect=True)
        answers.append(await shop.send(body, key))
        answers.append(await shop.send(body, key))
        payment = answers[-1].json()
        answers.append(await shop.send(body | {"amount": 1}, new_key()))
        shop.provider.tamper(shop.external_id(payment), cents=100)
        shop.provider.become(shop.external_id(payment), "paid")
        answers.append(await shop.notify(payment))
        shop.provider.tamper(shop.external_id(payment))
        answers.append(await shop.notify(payment))
        answers.append(await shop.refund(payment))
        for who, url in [(shop.bob, MINE), (shop.bob, f"{PAYMENTS}/{payment['public_id']}")]:
            answers.append(await shop.school.client.get(url, headers=shop.school.headers(who)))
        answers.append(await shop.school.client.get(PAYMENTS, headers=shop.school.headers(shop.admin)))

    # the answer to the wrong amount (the fourth) has no status of its own in the contract
    assert [a.status_code for a in answers[:3] + answers[4:]] == [503, 200, 422, 200, 200, 200, 200, 200]
    assert EMAIL not in "\n".join(a.text for a in answers)
    assert EMAIL not in caplog.text
    assert EMAIL not in "\n".join(r.getMessage() for r in caplog.records)


async def test_the_payers_address_is_not_stored(shop: Shop) -> None:
    payment = await shop.buy()

    assert payment["checkout"]["copy_paste"] in await shop.stored()  # the payment is in the database
    assert EMAIL not in await shop.stored()
    await shop.happens(payment, "paid")
    assert EMAIL not in await shop.stored()


# --- Hand entries ---


async def test_a_hand_entry_sent_again_with_its_key_is_written_once(shop: Shop) -> None:
    async def credit(key: str | None) -> dict[str, Any]:
        headers = shop.school.headers(shop.admin)
        if key is not None:
            headers["Idempotency-Key"] = key
        response = await shop.school.client.post(
            f"/api/people/{shop.bob.id}/balance",
            json={"lesson_kind": "group", "amount": 8, "comment": "Paid in cash"},
            headers=headers,
        )
        assert response.status_code == 200, response.text
        return response.json()

    key = new_key()
    first = await credit(key)
    again = await credit(key)

    assert again == first
    assert await shop.ledger() == [("manual", "group", 8)]

    await credit(new_key())
    await credit(None)
    await credit(None)

    assert await shop.left() == (32, 0)


@pytest.mark.parametrize("change", [{"amount": 9}, {"comment": "Another"}, {"lesson_kind": "individual"}])
async def test_the_key_of_another_hand_entry_is_refused(shop: Shop, change: dict[str, Any]) -> None:
    url = f"/api/people/{shop.bob.id}/balance"
    headers = shop.school.headers(shop.admin) | {"Idempotency-Key": new_key()}
    entry = {"lesson_kind": "group", "amount": 8, "comment": "Paid in cash"}
    first = await shop.school.client.post(url, json=entry, headers=headers)
    assert first.status_code == 200, first.text

    changed = await shop.school.client.post(url, json=entry | change, headers=headers)
    other = await shop.school.client.post(f"/api/people/{shop.cat.id}/balance", json=entry, headers=headers)

    assert refusal(changed) == (409, "entry_key_reused")
    assert refusal(other) == (409, "entry_key_reused")
    assert await shop.ledger() == [("manual", "group", 8)]
    assert await shop.ledger(shop.cat) == []


# --- Lost notifications ---


@pytest.fixture
def watch(
    sessions: async_sessionmaker[AsyncSession], provider: FakeProvider, paypal: FakeProvider
) -> PaymentWatch:
    return PaymentWatch(sessions, {"pix": provider, "card": provider, "paypal": paypal}, "http://school.test")


@pytest.mark.parametrize("before", ["pending", "expired"])
async def test_a_payment_without_a_notification_is_found_paid(
    shop: Shop, watch: PaymentWatch, before: PaymentStatus
) -> None:
    payment = await shop.buy()
    await shop.happens(payment, before)
    shop.provider.become(shop.external_id(payment), "paid")

    await watch.check()
    await watch.check()

    assert (await shop.show(payment))["status"] == "paid"
    assert await shop.ledger() == [("purchase", "group", 10)]


async def test_a_payment_the_provider_no_longer_has_is_over(shop: Shop) -> None:
    payment = await shop.buy()
    shop.provider.forget(shop.external_id(payment))

    response = await shop.notify(payment)

    assert response.status_code == 200, response.text
    shown = await shop.show(payment)
    assert (shown["status"], shown["checkout"]) == ("expired", None)
    assert (await shop.balance())["tracked"] is False


async def test_a_paid_payment_the_provider_no_longer_has_stays_paid(shop: Shop) -> None:
    payment = await shop.buy()
    await shop.happens(payment, "paid")
    shop.provider.forget(shop.external_id(payment))

    response = await shop.notify(payment)

    assert response.status_code == 200, response.text
    assert (await shop.show(payment))["status"] == "paid"
    assert await shop.ledger() == [("purchase", "group", 10)]


async def test_a_payment_that_is_gone_does_not_stop_the_check_of_the_others(
    shop: Shop, watch: PaymentWatch
) -> None:
    paid = await shop.buy()
    shop.provider.become(shop.external_id(paid), "paid")
    gone = await shop.buy()  # the newest is checked first
    shop.provider.forget(shop.external_id(gone))

    await watch.check()

    assert (await shop.show(gone))["status"] == "expired"
    assert (await shop.show(paid))["status"] == "paid"


async def test_only_payments_of_the_last_day_that_wait_are_checked(shop: Shop, watch: PaymentWatch) -> None:
    old = await shop.buy()
    await shop.age(old, timedelta(hours=25))
    recent = await shop.buy()
    await shop.age(recent, timedelta(hours=23))
    paid = await shop.buy()
    await shop.happens(paid, "paid")
    shop.provider.fetched.clear()

    await watch.check()

    assert shop.provider.fetched == [shop.external_id(recent)]


@pytest.mark.parametrize("error", [ProviderUnavailableError("down"), RuntimeError("a bug")])
async def test_a_payment_that_always_fails_does_not_stop_the_check_of_older_ones(
    shop: Shop, watch: PaymentWatch, monkeypatch: pytest.MonkeyPatch, error: Exception
) -> None:
    older = [await shop.buy() for _ in range(2)]
    broken = shop.external_id(await shop.buy())  # the newest is checked first
    fetch = shop.provider.fetch

    async def fail_for_one(external_id: str) -> ProviderPayment:
        if external_id == broken:
            raise error
        return await fetch(external_id)

    monkeypatch.setattr(shop.provider, "fetch", fail_for_one)
    for payment in older:
        shop.provider.become(shop.external_id(payment), "paid")

    await watch.check()
    await watch.check()

    assert [(await shop.show(payment))["status"] for payment in older] == ["paid", "paid"]


async def test_a_card_refused_at_first_may_still_be_paid(shop: Shop, watch: PaymentWatch) -> None:
    """The payer tries another card on the provider's page, and the notification is lost."""
    payment = await shop.buy()
    await shop.happens(payment, "failed")
    shop.provider.become(shop.external_id(payment), "paid")

    await watch.check()

    assert (await shop.show(payment))["status"] == "paid"


async def test_every_payment_gets_its_turn_however_many_wait(
    shop: Shop, watch: PaymentWatch, monkeypatch: pytest.MonkeyPatch
) -> None:
    """New payments of one student must not keep the older ones of others from being checked."""
    monkeypatch.setattr("app.modules.payments.watch.MAX_CHECKED", 2)
    payments = [await shop.buy() for _ in range(5)]
    for _ in range(3):
        await watch.check()

    assert set(shop.provider.fetched) == {shop.external_id(payment) for payment in payments}


async def test_a_provider_that_is_down_is_asked_once_a_pass_and_then_about_everything(
    shop: Shop, watch: PaymentWatch
) -> None:
    payments = [await shop.buy() for _ in range(3)]
    shop.provider.break_down("fetch", times=None)
    for passed in range(1, 6):
        await watch.check()
        assert len(shop.provider.fetched) == passed
    shop.provider.recover()
    for payment in payments:
        shop.provider.become(shop.external_id(payment), "paid")

    await watch.check()

    assert {(await shop.show(payment))["status"] for payment in payments} == {"paid"}


async def test_a_payment_the_provider_never_answered_about_is_over_in_an_hour(
    shop: Shop, watch: PaymentWatch
) -> None:
    body, key = await shop.body(), new_key()
    shop.provider.break_down("create", times=None)
    assert (await shop.send(body, key)).status_code == 503
    await watch.check()
    [waiting] = await shop.get(shop.bob, MINE)
    assert waiting["status"] == "pending"
    await shop.age(waiting, timedelta(minutes=61))

    await watch.check()

    assert [p["status"] for p in await shop.get(shop.bob, MINE)] == ["expired"]
    shop.provider.recover()
    again = await shop.send(body, key)
    assert (again.json()["status"], again.json()["checkout"]) == ("expired", None)


async def test_a_silent_provider_does_not_stop_the_check_of_another(shop: Shop, watch: PaymentWatch) -> None:
    by_paypal = await shop.buy(method="paypal")
    shop.paypal.become(shop.external_id(by_paypal), "paid")
    by_pix = await shop.buy()
    shop.provider.become(shop.external_id(by_pix), "paid")
    shop.provider.break_down("fetch")

    await watch.check()

    assert (await shop.show(by_paypal))["status"] == "paid"
    assert (await shop.show(by_pix))["status"] == "pending"

    await watch.check()

    assert (await shop.show(by_pix))["status"] == "paid"


# --- The lists ---


async def test_the_student_sees_their_last_twenty_payments_newest_first(shop: Shop) -> None:
    others = await shop.buy(who=shop.cat)
    made: list[str] = []
    for _ in range(21):
        payment = await shop.buy("group", 1)
        await shop.happens(payment, "paid")
        made.append(payment["public_id"])

    listed = await shop.get(shop.bob, MINE)

    assert [p["public_id"] for p in listed] == made[:0:-1]
    assert all(set(p) == PAYMENT_FIELDS for p in listed)
    assert [p["public_id"] for p in await shop.get(shop.cat, MINE)] == [others["public_id"]]


async def test_the_admin_sees_who_pays_what_and_through_whom(shop: Shop) -> None:
    first = await shop.buy("group", 10)
    second = await shop.buy("individual", 1, who=shop.cat, method="paypal")

    listed = await shop.get(shop.admin, PAYMENTS)

    assert [p["public_id"] for p in listed] == [second["public_id"], first["public_id"]]
    assert all(set(p) == ADMIN_FIELDS for p in listed)
    assert listed[1]["student"] == {"id": shop.bob.id, "name": None, "mc_nick": "Bob", "username": "bob"}
    assert listed[0]["student"]["username"] == "cat"
    assert [(p["provider"], p["method"], p["status"], p["amount_cents"]) for p in listed] == [
        ("fakepal", "paypal", "pending", 11_000),
        ("fake", "pix", "pending", 55_000),
    ]


async def test_the_admins_list_is_read_in_pages_without_gaps_or_repeats(shop: Shop) -> None:
    made = [(await shop.buy(who=who))["public_id"] for who in [shop.bob, shop.cat] * 2 + [shop.bob]]

    pages: list[list[str]] = []
    query: dict[str, int] = {"limit": 2}
    while page := await shop.get(shop.admin, PAYMENTS, **query):
        pages.append([p["public_id"] for p in page])
        query["before"] = page[-1]["id"]

    assert pages == [[made[4], made[3]], [made[2], made[1]], [made[0]]]


async def test_the_admins_list_gives_fifty_payments_when_not_told_how_many(shop: Shop) -> None:
    for _ in range(51):
        await shop.happens(await shop.buy("group", 1), "paid")

    assert len(await shop.get(shop.admin, PAYMENTS)) == 50
    assert len(await shop.get(shop.admin, PAYMENTS, limit=100)) == 51


@pytest.mark.parametrize("query", [{"limit": 0}, {"limit": 101}, {"before": 0}])
async def test_a_wrong_page_of_the_admins_list_is_refused(shop: Shop, query: dict[str, int]) -> None:
    response = await shop.school.client.get(PAYMENTS, params=query, headers=shop.school.headers(shop.admin))

    assert response.status_code == 422, response.text
