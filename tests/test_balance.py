"""The lesson balance: what the admin credits, what a conducted lesson costs and who may see it."""

from datetime import datetime
from typing import Any

import pytest
from fastapi import FastAPI

from app.modules.users.models import UserModel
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


@pytest.mark.xfail(strict=True, reason="A3")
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


# --- Conducting ---


@pytest.mark.xfail(strict=True, reason="A4")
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


@pytest.mark.xfail(strict=True, reason="A4")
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


@pytest.mark.xfail(strict=True, reason="A4")
async def test_a_lesson_conducted_in_the_panel_and_ended_in_game_is_charged_once(
    world: World, school: School
) -> None:
    await credit(school, world.admin, world.bob, 8)
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))

    await school.conduct(world.anna, lesson)
    await finish_in_game(school, world.anna, lesson)

    assert await left(school, world.bob) == (7, 0)
    assert [row["kind"] for row in await read(school, world.bob, HISTORY)] == ["lesson", "manual"]


@pytest.mark.xfail(strict=True, reason="A4")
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


@pytest.mark.xfail(strict=True, reason="A3")
async def test_a_cancelled_lesson_costs_nothing(world: World, school: School) -> None:
    await credit(school, world.admin, world.bob, 8)
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))

    await school.cancel(world.anna, lesson)

    assert await left(school, world.bob) == (8, 0)
    assert [row["kind"] for row in await read(school, world.bob, HISTORY)] == ["manual"]


@pytest.mark.xfail(strict=True, reason="A3")
async def test_a_student_who_was_never_credited_is_not_counted(world: World, school: School) -> None:
    untracked = {"tracked": False, "group": EMPTY, "individual": EMPTY}
    assert await read(school, world.bob, MINE) == untracked
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))

    await school.conduct(world.anna, lesson)

    assert await read(school, world.bob, MINE) == untracked
    assert await read(school, world.bob, HISTORY) == []


@pytest.mark.xfail(strict=True, reason="A4")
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


@pytest.mark.xfail(strict=True, reason="A4")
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


@pytest.mark.xfail(strict=True, reason="A4")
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


@pytest.mark.xfail(strict=True, reason="A3")
async def test_the_admin_takes_a_lesson_away_by_hand_with_a_comment(world: World, school: School) -> None:
    await credit(school, world.admin, world.bob, 8)

    await credit(school, world.admin, world.bob, -1, comment="Missed without a warning")

    assert await left(school, world.bob) == (7, 0)
    row = (await read(school, world.bob, HISTORY))[0]
    assert (row["lesson_kind"], row["amount"], row["kind"]) == ("group", -1, "manual")
    assert row["comment"] == "Missed without a warning"


# --- Deleting ---


@pytest.mark.xfail(strict=True, reason="A4")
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


@pytest.mark.xfail(strict=True, reason="A3")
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


@pytest.mark.xfail(strict=True, reason="A3")
async def test_a_student_cannot_get_another_students_balance_through_their_own_pages(
    world: World, school: School
) -> None:
    await credit(school, world.admin, world.cat, 8, comment="Only Cat's")

    for query in ({"student_id": world.cat.id}, {"id": world.cat.id}, {"person_id": world.cat.id}):
        balance = await read(school, world.bob, MINE, **query)

        assert balance == {"tracked": False, "group": EMPTY, "individual": EMPTY}
        assert await read(school, world.bob, HISTORY, **query) == []
