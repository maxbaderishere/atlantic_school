"""The lesson balance: what the admin credits, what a conducted lesson costs and who may see it."""

from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from fastapi import FastAPI
from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncEngine

from app.modules.balance.service import BalanceService, ChargedLesson
from app.modules.users.models import UserModel
from app.modules.users.roles import Actor
from tests.panel import PAST, School, World, school, when, world  # noqa: F401  (the fixtures)

CLASSROOM_TOKEN = "classroom-test-token"
MINE = "/api/my/balance"
HISTORY = "/api/my/balance/history"
ROW_FIELDS = {"id", "lesson_kind", "amount", "kind", "lesson_starts_at", "comment", "created_at"}
EMPTY = {"left": 0, "low": False, "used": False}


async def credit(
    school: School,
    admin: UserModel,
    student: UserModel,
    amount: int,
    lesson_kind: str = "group",
    comment: str = "Paid by Pix",
) -> dict[str, Any]:
    """Credit (or take away) lessons as the admin and return the new balance."""
    response = await school.post(
        admin,
        f"/api/people/{student.id}/balance",
        {"lesson_kind": lesson_kind, "amount": amount, "comment": comment},
    )
    assert response.status_code == 200, response.text
    return response.json()


async def read(school: School, student: UserModel, url: str, **query: Any) -> Any:
    """GET one of the student's own balance pages."""
    response = await school.client.get(url, params=query, headers=school.headers(student))
    assert response.status_code == 200, response.text
    return response.json()


async def left(school: School, student: UserModel) -> tuple[int, int]:
    """Return how many group and individual lessons the student has left."""
    balance = await read(school, student, MINE)
    return balance["group"]["left"], balance["individual"]["left"]


async def mark_absent(
    school: School, who: UserModel, lesson: dict[str, Any], absent: list[UserModel]
) -> dict[str, Any]:
    """Say who did not come to the lesson and return the lesson."""
    response = await school.client.put(
        f"/api/lessons/{lesson['id']}/attendance",
        json={"absent_ids": [student.id for student in absent]},
        headers=school.headers(who),
    )
    assert response.status_code == 200, response.text
    return response.json()


async def finish_in_game(school: School, teacher: UserModel, lesson: dict[str, Any]) -> None:
    """End the lesson the way the Classroom plugin does."""
    response = await school.client.post(
        f"/internal/classroom/lessons/{lesson['id']}/end",
        json={"nick": teacher.mc_nick},
        headers={"X-Classroom-Token": CLASSROOM_TOKEN},
    )
    assert response.status_code == 204, response.text


def moment(value: str) -> datetime:
    return datetime.fromisoformat(value)


@pytest.fixture(autouse=True)
def classroom_token(app: FastAPI, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(app.state, "classroom_token", CLASSROOM_TOKEN, raising=False)


# --- Crediting ---


async def test_the_student_sees_the_group_lessons_the_admin_credited(world: World, school: School) -> None:
    answer = await credit(school, world.admin, world.bob, 8, comment="Package of 8, paid by Pix")

    balance = await read(school, world.bob, MINE)
    assert balance == {
        "tracked": True,
        "group": {"left": 8, "low": False, "used": True},
        "individual": EMPTY,
    }
    assert answer == balance
    [row] = await read(school, world.bob, HISTORY)
    assert set(row) == ROW_FIELDS  # who made the entry is not for the student
    assert (row["lesson_kind"], row["amount"], row["kind"]) == ("group", 8, "manual")
    assert (row["comment"], row["lesson_starts_at"]) == ("Package of 8, paid by Pix", None)


@pytest.mark.parametrize(("amount", "low"), [(3, False), (2, True)])
async def test_a_balance_is_low_from_two_lessons_down(
    world: World, school: School, amount: int, low: bool
) -> None:
    answer = await credit(school, world.admin, world.bob, amount)

    assert answer["group"] == {"left": amount, "low": low, "used": True}


# --- Conducting ---


async def test_a_conducted_group_lesson_costs_every_participant_one_group_lesson(
    world: World, school: School
) -> None:
    for student in (world.bob, world.cat):
        await credit(school, world.admin, student, 8)
        await credit(school, world.admin, student, 2, "individual")
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))

    await school.conduct(world.anna, lesson)

    for student in (world.bob, world.cat):
        assert await left(school, student) == (7, 2)
        row = (await read(school, student, HISTORY))[0]
        assert (row["lesson_kind"], row["amount"], row["kind"]) == ("group", -1, "lesson")
        assert moment(row["lesson_starts_at"]) == moment(lesson["starts_at"])


async def test_a_lesson_of_an_individual_group_costs_an_individual_lesson(
    world: World, school: School
) -> None:
    created = await school.post(
        world.admin,
        "/api/groups",
        {"name": "Solo", "teacher_id": world.anna.id, "member_ids": [world.bob.id], "kind": "individual"},
    )
    assert created.status_code == 201, created.text
    await credit(school, world.admin, world.bob, 8)
    await credit(school, world.admin, world.bob, 4, "individual")
    lesson = await school.lesson(world.anna, created.json()["id"], when(PAST))

    await school.conduct(world.anna, lesson)

    assert await left(school, world.bob) == (8, 3)
    row = (await read(school, world.bob, HISTORY))[0]
    assert (row["lesson_kind"], row["amount"], row["kind"]) == ("individual", -1, "lesson")


async def test_a_lesson_conducted_in_the_panel_and_ended_in_game_is_charged_once(
    world: World, school: School
) -> None:
    await credit(school, world.admin, world.bob, 8)
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))

    await school.conduct(world.anna, lesson)
    await finish_in_game(school, world.anna, lesson)

    assert await left(school, world.bob) == (7, 0)
    assert [row["kind"] for row in await read(school, world.bob, HISTORY)] == ["lesson", "manual"]


async def test_a_lesson_ended_in_game_twice_and_then_conducted_in_the_panel_is_charged_once(
    world: World, school: School
) -> None:
    await credit(school, world.admin, world.bob, 8)
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))

    await finish_in_game(school, world.anna, lesson)
    await finish_in_game(school, world.anna, lesson)
    again = await school.post(world.anna, f"/api/lessons/{lesson['id']}/conduct")

    assert again.status_code == 409
    assert await left(school, world.bob) == (7, 0)
    assert [row["kind"] for row in await read(school, world.bob, HISTORY)] == ["lesson", "manual"]


async def test_a_cancelled_lesson_costs_nothing(world: World, school: School) -> None:
    await credit(school, world.admin, world.bob, 8)
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))

    await school.cancel(world.anna, lesson)

    assert await left(school, world.bob) == (8, 0)
    assert [row["kind"] for row in await read(school, world.bob, HISTORY)] == ["manual"]


async def test_a_student_who_was_never_credited_is_not_counted(world: World, school: School) -> None:
    untracked = {"tracked": False, "group": EMPTY, "individual": EMPTY}
    assert await read(school, world.bob, MINE) == untracked
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))

    await school.conduct(world.anna, lesson)

    assert await read(school, world.bob, MINE) == untracked
    assert await read(school, world.bob, HISTORY) == []


async def test_a_lesson_with_nothing_left_goes_into_debt_and_the_code_still_runs(
    world: World, school: School
) -> None:
    await credit(school, world.admin, world.bob, 1)
    await credit(school, world.admin, world.bob, -1)
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))

    await school.conduct(world.anna, lesson)

    assert (await read(school, world.bob, MINE))["group"] == {"left": -1, "low": True, "used": True}
    response = await school.post(
        world.bob,
        "/api/execute",
        {"type": "world", "name": "place", "args": {"x": 1, "y": 64, "z": 2, "block": "stone"}},
    )
    assert response.status_code == 200, response.text
    assert response.json()["ok"] is True


# --- Attendance ---


async def test_marking_a_student_absent_returns_the_lesson_and_taking_the_mark_off_charges_it_again(
    world: World, school: School
) -> None:
    for student in (world.bob, world.cat):
        await credit(school, world.admin, student, 8)
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))
    await school.conduct(world.anna, lesson)

    marked = await mark_absent(school, world.anna, lesson, [world.bob])

    attended = {p["id"]: p["attended"] for p in marked["participants"]}
    assert attended == {world.bob.id: False, world.cat.id: True}
    assert await left(school, world.bob) == (8, 0)
    assert await left(school, world.cat) == (7, 0)

    returned = await read(school, world.bob, HISTORY)
    await mark_absent(school, world.anna, lesson, [world.bob])

    assert await read(school, world.bob, HISTORY) == returned

    unmarked = await mark_absent(school, world.anna, lesson, [])

    assert all(p["attended"] for p in unmarked["participants"])
    assert await left(school, world.bob) == (7, 0)
    rows = [row for row in await read(school, world.bob, HISTORY) if row["kind"] != "manual"]
    assert [(row["kind"], row["amount"]) for row in rows] == [
        ("lesson", -1),
        ("lesson_return", 1),
        ("lesson", -1),
    ]


async def test_a_teacher_cannot_mark_attendance_on_another_teachers_lesson(
    world: World, school: School
) -> None:
    await credit(school, world.admin, world.bob, 8)
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))
    await school.conduct(world.anna, lesson)

    response = await school.client.put(
        f"/api/lessons/{lesson['id']}/attendance",
        json={"absent_ids": [world.bob.id]},
        headers=school.headers(world.olga),
    )

    assert response.status_code == 404
    assert response.json()["data"] == {"code": "lesson_not_found"}
    assert await left(school, world.bob) == (7, 0)


async def test_a_lesson_from_before_the_first_credit_is_never_charged_by_the_marks(
    world: World, school: School
) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))
    await school.conduct(world.anna, lesson)
    await credit(school, world.admin, world.bob, 8)

    await mark_absent(school, world.anna, lesson, [world.bob])
    await mark_absent(school, world.anna, lesson, [])

    assert await left(school, world.bob) == (8, 0)
    assert [row["kind"] for row in await read(school, world.bob, HISTORY)] == ["manual"]


async def test_the_marks_of_a_charged_lesson_keep_to_its_balance_when_the_group_changes_its_kind(
    world: World, school: School
) -> None:
    await credit(school, world.admin, world.dan, 8)
    await credit(school, world.admin, world.dan, 4, "individual")
    lesson = await school.lesson(world.olga, world.beta["id"], when(PAST))
    await school.conduct(world.olga, lesson)
    changed = await school.patch(world.admin, f"/api/groups/{world.beta['id']}", {"kind": "individual"})
    assert changed.status_code == 200, changed.text

    await mark_absent(school, world.olga, lesson, [world.dan])
    assert await left(school, world.dan) == (8, 4)

    await mark_absent(school, world.olga, lesson, [])
    assert await left(school, world.dan) == (7, 4)


async def test_a_past_lesson_is_charged_by_the_kind_the_group_had_when_it_took_place(
    world: World, school: School
) -> None:
    await credit(school, world.admin, world.dan, 8)
    await credit(school, world.admin, world.dan, 4, "individual")
    past = await school.lesson(world.olga, world.beta["id"], when(PAST))
    changed = await school.patch(world.admin, f"/api/groups/{world.beta['id']}", {"kind": "individual"})
    assert changed.status_code == 200, changed.text
    later = await school.lesson(world.olga, world.beta["id"], when(PAST, 1))

    await school.conduct(world.olga, past)
    assert await left(school, world.dan) == (7, 4)

    await school.conduct(world.olga, later)  # added after the change: it was never a group lesson
    assert await left(school, world.dan) == (7, 3)


async def test_shrinking_a_group_to_an_individual_one_keeps_its_past_lessons_group_lessons(
    world: World, school: School
) -> None:
    for student in (world.bob, world.cat):
        await credit(school, world.admin, student, 8)
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))
    changed = await school.patch(
        world.admin,
        f"/api/groups/{world.alpha['id']}",
        {"kind": "individual", "member_ids": [world.bob.id]},
    )
    assert changed.status_code == 200, changed.text

    await finish_in_game(school, world.anna, lesson)

    assert await left(school, world.bob) == (7, 0)
    assert await left(school, world.cat) == (7, 0)


async def test_a_lesson_that_has_not_ended_follows_the_new_kind_of_the_group(
    world: World, school: School
) -> None:
    await credit(school, world.admin, world.dan, 8)
    await credit(school, world.admin, world.dan, 4, "individual")
    now = datetime.now(UTC)
    going_on = await school.lesson(world.olga, world.beta["id"], now - timedelta(minutes=10))
    changed = await school.patch(world.admin, f"/api/groups/{world.beta['id']}", {"kind": "individual"})
    assert changed.status_code == 200, changed.text

    await school.conduct(world.olga, going_on)

    assert await left(school, world.dan) == (8, 3)


async def test_a_past_lesson_moved_ahead_follows_the_group_again(world: World, school: School) -> None:
    await credit(school, world.admin, world.dan, 8)
    await credit(school, world.admin, world.dan, 4, "individual")
    lesson = await school.lesson(world.olga, world.beta["id"], when(PAST))
    await school.patch(world.admin, f"/api/groups/{world.beta['id']}", {"kind": "individual"})
    starts = datetime.now(UTC) - timedelta(minutes=10)
    moved = await school.patch(
        world.admin,
        f"/api/lessons/{lesson['id']}",
        {"starts_at": starts.isoformat(), "ends_at": (starts + timedelta(hours=1)).isoformat()},
    )
    assert moved.status_code == 200, moved.text

    await school.conduct(world.olga, lesson)

    assert await left(school, world.dan) == (8, 3)


async def test_attendance_is_marked_only_on_a_conducted_lesson(world: World, school: School) -> None:
    await credit(school, world.admin, world.bob, 8)
    planned = await school.lesson(world.anna, world.alpha["id"], when(PAST))
    cancelled = await school.lesson(world.anna, world.alpha["id"], when(PAST, 1))
    await school.cancel(world.anna, cancelled)

    for lesson in (planned, cancelled):
        response = await school.client.put(
            f"/api/lessons/{lesson['id']}/attendance",
            json={"absent_ids": [world.bob.id]},
            headers=school.headers(world.anna),
        )

        assert response.status_code == 409, response.text
        assert response.json()["data"] == {"code": "lesson_not_conducted"}
    assert await left(school, world.bob) == (8, 0)


async def test_attendance_names_only_participants_and_a_refusal_changes_nothing(
    world: World, school: School
) -> None:
    await credit(school, world.admin, world.bob, 8)
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))
    await school.conduct(world.anna, lesson)

    for stranger in (world.dan.id, 999999):
        response = await school.client.put(
            f"/api/lessons/{lesson['id']}/attendance",
            json={"absent_ids": [world.bob.id, stranger]},
            headers=school.headers(world.anna),
        )

        assert response.status_code == 404, response.text
        assert response.json()["data"] == {"code": "person_not_found"}
    assert await left(school, world.bob) == (7, 0)
    [listed] = await school.calendar(world.anna)
    assert all(p["attended"] for p in listed["participants"])


async def test_a_mark_does_not_erase_the_feedback_and_saving_feedback_keeps_the_mark(
    world: World, school: School
) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))
    await school.conduct(world.anna, lesson)

    async def give(text: str) -> dict[str, Any]:
        response = await school.client.put(
            f"/api/lessons/{lesson['id']}/feedback",
            json={"feedback": "", "participants": [{"student_id": world.bob.id, "feedback": text}]},
            headers=school.headers(world.anna),
        )
        assert response.status_code == 200, response.text
        return response.json()

    await give("See you next time")
    marked = await mark_absent(school, world.anna, lesson, [world.bob])
    saved = await give("Get well soon")

    of_bob = [
        next(p for p in answer["participants"] if p["id"] == world.bob.id) for answer in (marked, saved)
    ]
    assert [(p["feedback"], p["attended"]) for p in of_bob] == [
        ("See you next time", False),
        ("Get well soon", False),
    ]


async def test_the_admin_takes_a_lesson_away_by_hand_with_a_comment(world: World, school: School) -> None:
    await credit(school, world.admin, world.bob, 8)

    await credit(school, world.admin, world.bob, -1, comment="Missed without a warning")

    assert await left(school, world.bob) == (7, 0)
    row = (await read(school, world.bob, HISTORY))[0]
    assert (row["lesson_kind"], row["amount"], row["kind"]) == ("group", -1, "manual")
    assert row["comment"] == "Missed without a warning"


# --- Deleting ---


async def test_deleting_a_conducted_lesson_returns_it_and_keeps_its_date_in_the_history(
    world: World, school: School
) -> None:
    await credit(school, world.admin, world.bob, 8)
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))
    await school.conduct(world.anna, lesson)

    response = await school.client.delete(f"/api/lessons/{lesson['id']}", headers=school.headers(world.admin))

    assert response.status_code == 204, response.text
    assert await left(school, world.bob) == (8, 0)
    returned, charged, _ = await read(school, world.bob, HISTORY)
    assert (returned["kind"], returned["amount"]) == ("lesson_return", 1)
    assert (charged["kind"], charged["amount"]) == ("lesson", -1)
    starts = moment(lesson["starts_at"])
    assert moment(returned["lesson_starts_at"]) == moment(charged["lesson_starts_at"]) == starts


# --- Access ---


@pytest.mark.parametrize("who", ["bob", "anna"])
async def test_only_the_admin_reaches_the_balance_of_a_person(world: World, school: School, who: str) -> None:
    await credit(school, world.admin, world.cat, 8)
    caller: UserModel = getattr(world, who)

    for person in (world.cat, world.bob):
        url = f"/api/people/{person.id}/balance"
        seen = await school.client.get(url, headers=school.headers(caller))
        changed = await school.post(caller, url, {"lesson_kind": "group", "amount": 5, "comment": "Gift"})

        assert (seen.status_code, changed.status_code) == (403, 403)

    assert await left(school, world.cat) == (8, 0)
    assert (await read(school, world.bob, MINE))["tracked"] is False


async def test_a_student_cannot_get_another_students_balance_through_their_own_pages(
    world: World, school: School
) -> None:
    await credit(school, world.admin, world.cat, 8, comment="Only Cat's")

    for query in ({"student_id": world.cat.id}, {"id": world.cat.id}, {"person_id": world.cat.id}):
        balance = await read(school, world.bob, MINE, **query)

        assert balance == {"tracked": False, "group": EMPTY, "individual": EMPTY}
        assert await read(school, world.bob, HISTORY, **query) == []


# --- Refusals ---


@pytest.mark.parametrize(
    "change",
    [
        {"amount": 0},
        {"amount": 201},
        {"amount": -201},
        {"amount": 1.5},
        {"comment": ""},
        {"comment": "   "},
        {"comment": "x" * 201},
        {"comment": "a\x00b"},
        {"comment": "two\nlines"},
        {"comment": "a\tb"},
        {"comment": "a\x7fb"},
        {"comment": "a\x9fb"},
        {"lesson_kind": "trial"},
    ],
)
async def test_a_wrong_hand_entry_is_refused_and_writes_nothing(
    world: World, school: School, change: dict[str, Any]
) -> None:
    body = {"lesson_kind": "group", "amount": 8, "comment": "Paid"} | change

    response = await school.post(world.admin, f"/api/people/{world.bob.id}/balance", body)

    assert response.status_code == 422, response.text
    assert await read(school, world.bob, HISTORY) == []


async def test_the_largest_amounts_are_taken_and_the_comment_is_trimmed(world: World, school: School) -> None:
    await credit(school, world.admin, world.bob, 200)
    await credit(school, world.admin, world.bob, -200, comment="  Mistake  ")

    assert await left(school, world.bob) == (0, 0)
    assert (await read(school, world.bob, HISTORY))[0]["comment"] == "Mistake"


@pytest.mark.parametrize(
    ("who", "status", "code"), [(None, 404, "person_not_found"), ("anna", 409, "wrong_role")]
)
async def test_only_an_existing_student_has_a_balance(
    world: World, school: School, who: str | None, status: int, code: str
) -> None:
    url = f"/api/people/{getattr(world, who).id if who else 9999}/balance"

    seen = await school.client.get(url, headers=school.headers(world.admin))
    changed = await school.post(world.admin, url, {"lesson_kind": "group", "amount": 5, "comment": "Gift"})

    for response in (seen, changed):
        assert response.status_code == status, response.text
        assert response.json()["data"] == {"code": code}


async def test_a_guest_does_not_see_a_balance(school: School) -> None:
    for url in (MINE, HISTORY):
        assert (await school.client.get(url)).status_code == 401


# --- History pages ---


async def test_the_history_is_read_in_pages_without_gaps_or_repeats(world: World, school: School) -> None:
    for amount in range(1, 6):
        await credit(school, world.admin, world.bob, amount)
        await credit(school, world.admin, world.cat, amount)

    pages: list[list[int]] = []
    query: dict[str, int] = {"limit": 2}
    while page := await read(school, world.bob, HISTORY, **query):
        pages.append([row["amount"] for row in page])
        query["before"] = page[-1]["id"]

    assert pages == [[5, 4], [3, 2], [1]]


@pytest.mark.parametrize("query", [{"limit": 0}, {"limit": 101}, {"before": 0}])
async def test_a_wrong_history_page_is_refused(world: World, school: School, query: dict[str, int]) -> None:
    response = await school.client.get(HISTORY, params=query, headers=school.headers(world.bob))

    assert response.status_code == 422


# --- The service the schedule calls ---


async def charged_lesson(school: School, world: World) -> ChargedLesson:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))
    return ChargedLesson(id=lesson["id"], starts_at=moment(lesson["starts_at"]))


def teacher(world: World) -> Actor:
    return Actor(id=world.anna.id, role="teacher")


async def rows_of(school: School, student: UserModel) -> list[tuple[str, str, int]]:
    """The student's rows about lessons, oldest first."""
    rows = await read(school, student, HISTORY)
    return [(r["kind"], r["lesson_kind"], r["amount"]) for r in reversed(rows) if r["kind"] != "manual"]


async def test_a_lesson_is_charged_once_and_only_to_students_who_are_counted(
    world: World, school: School
) -> None:
    await credit(school, world.admin, world.bob, 8)
    lesson = await charged_lesson(school, world)
    service = BalanceService(school.session)

    for _ in range(2):
        await service.charge_lesson(lesson, "group", [world.bob.id, world.cat.id], teacher(world))
    await school.session.commit()

    assert await rows_of(school, world.bob) == [("lesson", "group", -1)]
    assert (await read(school, world.cat, MINE))["tracked"] is False


async def test_a_returned_lesson_goes_back_and_is_charged_again_on_the_same_balance(
    world: World, school: School
) -> None:
    await credit(school, world.admin, world.bob, 8)
    await credit(school, world.admin, world.cat, 8)
    lesson = await charged_lesson(school, world)
    service = BalanceService(school.session)
    actor = teacher(world)
    both = [world.bob.id, world.cat.id]
    await service.charge_lesson(lesson, "individual", both, actor)

    for _ in range(2):
        await service.return_lesson(lesson, [world.bob.id], actor)
    # a returned lesson comes back only through charge_again
    await service.charge_lesson(lesson, "group", both, actor)
    await school.session.commit()

    assert await rows_of(school, world.bob) == [
        ("lesson", "individual", -1),
        ("lesson_return", "individual", 1),
    ]

    for _ in range(2):
        await service.charge_again(lesson, both, actor)
    await school.session.commit()

    assert await rows_of(school, world.bob) == [
        ("lesson", "individual", -1),
        ("lesson_return", "individual", 1),
        ("lesson", "individual", -1),
    ]
    assert await rows_of(school, world.cat) == [("lesson", "individual", -1)]

    await service.return_lesson(lesson, [world.bob.id], actor)
    await school.session.commit()

    assert await left(school, world.bob) == (8, 0)


async def test_a_lesson_that_was_not_charged_is_neither_returned_nor_charged_again(
    world: World, school: School
) -> None:
    lesson = await charged_lesson(school, world)
    service = BalanceService(school.session)
    await credit(school, world.admin, world.bob, 8)

    await service.return_lesson(lesson, [world.bob.id], teacher(world))
    await service.charge_again(lesson, [world.bob.id], teacher(world))
    await school.session.commit()

    assert await rows_of(school, world.bob) == []


# --- What the panel is told ---

PARTICIPANT_FIELDS = {"id", "name", "mc_nick", "username", "feedback", "attended", "out_of_lessons"}


async def tracked_in_the_list(school: School, admin: UserModel) -> dict[str, bool]:
    """Return ``balance_tracked`` of everyone in the people list, by login."""
    response = await school.client.get("/api/people", headers=school.headers(admin))
    assert response.status_code == 200, response.text
    return {person["username"]: person["balance_tracked"] for person in response.json()}


async def out_of_lessons(school: School, who: UserModel) -> dict[str, bool]:
    """Return ``out_of_lessons`` of the participants of the only lesson of the past, by login."""
    [lesson] = await school.calendar(who)
    return {p["username"]: p["out_of_lessons"] for p in lesson["participants"]}


async def test_the_people_list_says_whose_lessons_are_counted(world: World, school: School) -> None:
    await credit(school, world.admin, world.bob, 8)
    await credit(school, world.admin, world.cat, 1, "individual")
    await credit(school, world.admin, world.cat, -1, "individual")  # nothing left, still counted

    tracked = await tracked_in_the_list(school, world.admin)

    assert tracked == {"boss": False, "anna": False, "olga": False, "bob": True, "cat": True, "dan": False}


async def test_a_changed_person_still_says_whether_their_lessons_are_counted(
    world: World, school: School
) -> None:
    await credit(school, world.admin, world.bob, 8)

    for person, tracked in ((world.bob, True), (world.cat, False)):
        response = await school.patch(world.admin, f"/api/people/{person.id}", {"name": "New Name"})

        assert response.status_code == 200, response.text
        assert response.json()["balance_tracked"] is tracked


@pytest.mark.parametrize("conducted", [False, True])
@pytest.mark.parametrize(("balance", "out"), [(1, False), (0, True), (-1, True)])
async def test_the_lesson_card_says_who_has_run_out(
    world: World, school: School, conducted: bool, balance: int, out: bool
) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))
    if conducted:
        await school.conduct(world.anna, lesson)  # nobody is counted yet, so nothing is charged
    await credit(school, world.admin, world.bob, 1)
    if balance != 1:
        await credit(school, world.admin, world.bob, balance - 1)

    assert await out_of_lessons(school, world.anna) == {"bob": out, "cat": False}


async def test_the_charge_of_the_last_lesson_shows_in_the_answer_of_conducting(
    world: World, school: School
) -> None:
    await credit(school, world.admin, world.bob, 1)
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))

    conducted = await school.conduct(world.anna, lesson)

    assert {p["username"]: p["out_of_lessons"] for p in conducted["participants"]} == {
        "bob": True,
        "cat": False,
    }


async def test_only_the_balance_of_the_kind_of_the_group_counts(world: World, school: School) -> None:
    await credit(school, world.admin, world.bob, 4, "individual")  # no group lessons at all
    await credit(school, world.admin, world.cat, 4)
    await school.lesson(world.anna, world.alpha["id"], when(PAST))

    assert await out_of_lessons(school, world.anna) == {"bob": True, "cat": False}


async def test_the_flag_follows_the_present_kind_of_the_group(world: World, school: School) -> None:
    created = await school.post(
        world.admin,
        "/api/groups",
        {"name": "Solo", "teacher_id": world.anna.id, "member_ids": [world.bob.id], "kind": "individual"},
    )
    assert created.status_code == 201, created.text
    await credit(school, world.admin, world.bob, 4)
    await school.conduct(world.anna, await school.lesson(world.anna, created.json()["id"], when(PAST)))

    assert await out_of_lessons(school, world.anna) == {"bob": True}
    changed = await school.patch(world.admin, f"/api/groups/{created.json()['id']}", {"kind": "group"})
    assert changed.status_code == 200, changed.text
    assert await out_of_lessons(school, world.anna) == {"bob": False}


@pytest.mark.parametrize(("lesson_kind", "out"), [("group", False), ("individual", True)])
async def test_a_past_lesson_not_marked_yet_warns_about_the_balance_it_will_be_charged_to(
    world: World, school: School, lesson_kind: str, out: bool
) -> None:
    await credit(school, world.admin, world.dan, 5, lesson_kind)
    await school.lesson(world.olga, world.beta["id"], when(PAST))
    changed = await school.patch(world.admin, f"/api/groups/{world.beta['id']}", {"kind": "individual"})
    assert changed.status_code == 200, changed.text

    assert await out_of_lessons(school, world.olga) == {"dan": out}


async def test_the_teacher_learns_who_has_run_out_but_no_numbers(world: World, school: School) -> None:
    await credit(school, world.admin, world.bob, -3)
    await school.lesson(world.anna, world.alpha["id"], when(PAST))

    [lesson] = await school.calendar(world.anna)
    people = await school.client.get("/api/people", headers=school.headers(world.anna))

    assert all(set(p) == PARTICIPANT_FIELDS for p in lesson["participants"])
    assert people.status_code == 403


async def test_each_list_of_the_panel_reads_the_ledger_once(
    world: World, school: School, engine: AsyncEngine
) -> None:
    for student in (world.bob, world.cat, world.dan):
        await credit(school, world.admin, student, 8)
    await school.lesson(world.anna, world.alpha["id"], when(PAST))
    await school.lesson(world.olga, world.beta["id"], when(PAST, 1))
    statements: list[str] = []

    def count(conn: Any, cursor: Any, statement: str, parameters: Any, context: Any, many: bool) -> None:
        statements.append(statement)

    def ledger_reads() -> int:
        reads = sum("lesson_ledger" in statement for statement in statements)
        statements.clear()
        return reads

    event.listen(engine.sync_engine, "before_cursor_execute", count)
    try:
        await school.calendar(world.admin)
        lessons = ledger_reads()
        await tracked_in_the_list(school, world.admin)
        people = ledger_reads()
    finally:
        event.remove(engine.sync_engine, "before_cursor_execute", count)

    assert (lessons, people) == (1, 1)
