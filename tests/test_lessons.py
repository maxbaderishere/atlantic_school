"""Lessons: who may do what with them, the life of a lesson from planned to conducted, feedback and deletion."""

import importlib
from datetime import timedelta
from pathlib import Path
from typing import Any

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, event, inspect, text, update
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession

from app.modules.schedule.models import LessonModel
from tests.panel import FUTURE, PAST, School, World, school, when, world  # noqa: F401  (the fixtures)

ROOT = Path(__file__).resolve().parents[1]
PERSON_REF = {"id", "name", "mc_nick", "username"}
LESSON_FIELDS = {
    "id",
    "group",
    "teacher",
    "participants",
    "starts_at",
    "ends_at",
    "series_id",
    "status",
    "feedback",
    "feedback_shared",
}
NOT_FOUND = {"ok": False, "error": "No such lesson", "data": {"code": "lesson_not_found"}}


# --- Creating ---


async def test_a_teacher_creates_a_lesson_in_own_group(world: World, school: School) -> None:
    starts = when(FUTURE, 0, 10)

    response = await school.post(
        world.anna,
        "/api/lessons",
        {
            "group_id": world.alpha["id"],
            "starts_at": starts.isoformat(),
            "ends_at": (starts + timedelta(hours=1)).isoformat(),
        },
    )

    assert response.status_code == 201
    [lesson] = response.json()
    assert set(lesson) == LESSON_FIELDS
    assert lesson["group"] == {"id": world.alpha["id"], "name": "Alpha"}
    assert lesson["teacher"] == {"id": world.anna.id, "name": None, "mc_nick": "Annie", "username": "anna"}
    assert [p["username"] for p in lesson["participants"]] == ["bob", "cat"]
    assert all(
        set(p) == PERSON_REF | {"feedback", "attended", "out_of_lessons"} and p["feedback"] == ""
        for p in lesson["participants"]
    )
    assert (lesson["status"], lesson["feedback"], lesson["series_id"]) == ("planned", "", None)
    assert (lesson["starts_at"], lesson["ends_at"]) == ("2040-03-05T10:00:00Z", "2040-03-05T11:00:00Z")
    assert "public_id" not in response.text
    assert "password" not in response.text


async def test_the_admin_creates_lessons_for_any_group_and_names_a_substitute(
    world: World, school: School
) -> None:
    own = await school.lesson(world.admin, world.alpha["id"], when(FUTURE, 0, 10))
    substituted = await school.lesson(
        world.admin, world.alpha["id"], when(FUTURE, 1, 10), teacher_id=world.olga.id
    )

    assert own["teacher"]["id"] == world.anna.id
    assert substituted["teacher"]["id"] == world.olga.id
    assert [lesson["id"] for lesson in await school.future_calendar(world.anna)] == [own["id"]]
    assert [lesson["id"] for lesson in await school.future_calendar(world.olga)] == [substituted["id"]]


async def test_a_teacher_cannot_make_a_lesson_in_another_teachers_group(world: World, school: School) -> None:
    mine = await school.lessons(world.anna, world.alpha["id"], when(FUTURE), expect=201)
    foreign = await school.lessons(world.anna, world.beta["id"], when(FUTURE, 1), expect=404)
    ghost = await school.lessons(world.anna, 999999, when(FUTURE, 1), expect=404)

    assert mine
    assert foreign == ghost
    assert foreign == {"ok": False, "error": "No such group", "data": {"code": "group_not_found"}}
    assert [lesson["id"] for lesson in await school.future_calendar(world.olga)] == []


async def test_a_teacher_may_name_only_himself_as_the_teacher_of_a_lesson(
    world: World, school: School
) -> None:
    await school.lessons(world.anna, world.alpha["id"], when(FUTURE), teacher_id=world.anna.id)
    refused = await school.lessons(
        world.anna, world.alpha["id"], when(FUTURE, 1), expect=403, teacher_id=world.olga.id
    )
    unknown = await school.lessons(
        world.anna, world.alpha["id"], when(FUTURE, 1), expect=403, teacher_id=999999
    )

    assert refused == unknown
    assert refused["data"] == {"code": "forbidden"}


async def test_a_substitute_must_be_a_real_active_teacher_or_admin(world: World, school: School) -> None:
    group, starts = world.alpha["id"], when(FUTURE)

    unknown = await school.lessons(world.admin, group, starts, expect=404, teacher_id=999999)
    student = await school.lessons(world.admin, group, starts, expect=409, teacher_id=world.bob.id)
    await school.change(world.olga, is_active=False)
    disabled = await school.lessons(world.admin, group, starts, expect=404, teacher_id=world.olga.id)
    admin_teaches = await school.lessons(world.admin, group, starts, teacher_id=world.admin.id)

    assert unknown["data"] == disabled["data"] == {"code": "person_not_found"}
    assert student["data"] == {"code": "wrong_role"}
    assert admin_teaches[0]["teacher"]["id"] == world.admin.id


@pytest.mark.parametrize(
    "change",
    [
        {"starts_at": "2040-03-05T10:00:00"},
        {"ends_at": "2040-03-05T10:00:00+00:00"},
        {"ends_at": "2040-03-05T09:00:00+00:00"},
        {"ends_at": "2040-03-05T18:01:00+00:00"},
        {"group_id": 0},
        {"teacher_id": 0},
        {"surprise": 1},
        {"repeat": {"weekdays": [], "until": "2040-04-05", "timezone": "UTC"}},
        {"repeat": {"weekdays": [7], "until": "2040-04-05", "timezone": "UTC"}},
        {"repeat": {"weekdays": [0], "until": "2040-04-05", "timezone": "UTC", "extra": 1}},
    ],
)
async def test_a_lesson_with_bad_times_or_fields_is_refused(
    world: World, school: School, change: dict[str, Any]
) -> None:
    body = {
        "group_id": world.alpha["id"],
        "starts_at": "2040-03-05T10:00:00+00:00",
        "ends_at": "2040-03-05T11:00:00+00:00",
    } | change

    response = await school.post(world.anna, "/api/lessons", body)

    assert response.status_code == 422
    assert await school.future_calendar(world.anna) == []


async def test_a_lesson_may_last_eight_hours_and_may_lie_in_the_past(world: World, school: School) -> None:
    long = await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 8), minutes=8 * 60)
    past = await school.lesson(world.anna, world.alpha["id"], when(PAST))

    assert long["ends_at"] == "2040-03-05T16:00:00Z"
    assert past["status"] == "planned"


async def test_times_in_another_offset_are_stored_as_the_same_moment(world: World, school: School) -> None:
    response = await school.post(
        world.anna,
        "/api/lessons",
        {
            "group_id": world.alpha["id"],
            "starts_at": "2040-03-05T12:00:00+02:00",
            "ends_at": "2040-03-05T13:00:00+02:00",
        },
    )

    assert response.status_code == 201
    assert response.json()[0]["starts_at"] == "2040-03-05T10:00:00Z"


# --- Listing ---


async def test_a_teacher_sees_own_lessons_and_the_admin_sees_all(world: World, school: School) -> None:
    mine = await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0))
    theirs = await school.lesson(world.olga, world.beta["id"], when(FUTURE, 1))

    assert [x["id"] for x in await school.future_calendar(world.anna)] == [mine["id"]]
    assert [x["id"] for x in await school.future_calendar(world.olga)] == [theirs["id"]]
    assert [x["id"] for x in await school.future_calendar(world.admin)] == [mine["id"], theirs["id"]]
    assert [x["id"] for x in await school.future_calendar(world.admin, teacher_id=world.olga.id)] == [
        theirs["id"]
    ]
    assert await school.future_calendar(world.admin, teacher_id=world.admin.id) == []
    assert await school.future_calendar(world.admin, teacher_id=999999) == []


async def test_a_teacher_cannot_look_at_the_lessons_of_another_teacher(world: World, school: School) -> None:
    await school.lesson(world.olga, world.beta["id"], when(FUTURE))
    window = {"from": when(FUTURE, -1).isoformat(), "to": when(FUTURE, 3).isoformat()}

    own = await school.client.get(
        "/api/lessons", params=window | {"teacher_id": world.anna.id}, headers=school.headers(world.anna)
    )
    other = await school.client.get(
        "/api/lessons", params=window | {"teacher_id": world.olga.id}, headers=school.headers(world.anna)
    )
    ghost = await school.client.get(
        "/api/lessons", params=window | {"teacher_id": 999999}, headers=school.headers(world.anna)
    )

    assert own.status_code == 200
    assert (other.status_code, ghost.status_code) == (404, 404)
    assert other.json() == ghost.json()
    assert other.json()["data"] == {"code": "person_not_found"}


async def test_the_list_holds_the_lessons_that_overlap_the_range_sorted_by_start(
    world: World, school: School
) -> None:
    before = await school.lesson(
        world.anna, world.alpha["id"], when(FUTURE, 0, 8)
    )  # ends at the start of the range
    inside = await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 11))
    straddling = await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 9, 30))  # 9:30-10:30
    after = await school.lesson(
        world.anna, world.alpha["id"], when(FUTURE, 0, 14)
    )  # starts at the end of the range

    response = await school.client.get(
        "/api/lessons",
        params={"from": when(FUTURE, 0, 9).isoformat(), "to": when(FUTURE, 0, 14).isoformat()},
        headers=school.headers(world.anna),
    )

    assert before["id"] and after["id"]
    assert [x["id"] for x in response.json()] == [straddling["id"], inside["id"]]


@pytest.mark.parametrize(
    "params",
    [
        {},
        {"from": "2040-03-05T00:00:00+00:00"},
        {"from": "2040-03-05T00:00:00", "to": "2040-03-06T00:00:00"},
        {"from": "2040-03-06T00:00:00+00:00", "to": "2040-03-05T00:00:00+00:00"},
        {"from": "2040-03-05T00:00:00+00:00", "to": "2040-03-05T00:00:00+00:00"},
        {"from": "2040-03-05T00:00:00+00:00", "to": "2040-06-14T00:00:00+00:00"},
        {"from": "2040-03-05T00:00:00+00:00", "to": "2040-03-06T00:00:00+00:00", "teacher_id": 0},
    ],
)
async def test_a_bad_range_is_refused(world: World, school: School, params: dict[str, str]) -> None:
    await school.lesson(world.anna, world.alpha["id"], when(FUTURE))  # the feature is there

    response = await school.client.get("/api/lessons", params=params, headers=school.headers(world.anna))

    assert response.status_code == 422


async def test_a_range_of_a_hundred_days_is_fine(world: World, school: School) -> None:
    await school.lesson(world.anna, world.alpha["id"], when(FUTURE))
    response = await school.client.get(
        "/api/lessons",
        params={"from": "2040-03-05T00:00:00+00:00", "to": "2040-06-13T00:00:00+00:00"},
        headers=school.headers(world.anna),
    )

    assert response.status_code == 200
    assert len(response.json()) == 1


async def test_a_month_of_lessons_costs_the_same_queries_as_one(
    world: World,
    school: School,
    engine: AsyncEngine,
) -> None:
    statements: list[str] = []

    def count(conn: Any, cursor: Any, statement: str, *rest: Any) -> None:
        statements.append(statement)

    async def listing() -> int:
        statements.clear()
        await school.future_calendar(world.admin)
        return len(statements)

    await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0))
    event.listen(engine.sync_engine, "before_cursor_execute", count)
    try:
        one = await listing()
        for day in range(1, 6):
            await school.lesson(world.anna, world.alpha["id"], when(FUTURE, day))
            await school.lesson(world.olga, world.beta["id"], when(FUTURE, day))
        await school.conduct(world.olga, await school.lesson(world.olga, world.beta["id"], when(PAST, 3)))
        many = await listing()
    finally:
        event.remove(engine.sync_engine, "before_cursor_execute", count)

    assert one > 0
    assert many == one


# --- Moving and substituting ---


async def test_a_teacher_moves_a_planned_lesson_also_across_its_own_old_time(
    world: World, school: School
) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 10))
    url = f"/api/lessons/{lesson['id']}"

    shifted = await school.patch(
        world.anna,
        url,
        {
            "starts_at": when(FUTURE, 0, 10, 30).isoformat(),
            "ends_at": when(FUTURE, 0, 11, 30).isoformat(),
        },
    )

    assert shifted.status_code == 200
    assert set(shifted.json()) == LESSON_FIELDS
    assert shifted.json()["starts_at"] == "2040-03-05T10:30:00Z"
    assert shifted.json()["id"] == lesson["id"]
    assert len(await school.future_calendar(world.anna)) == 1


async def test_a_move_needs_both_times_and_something_to_change(world: World, school: School) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(FUTURE))
    url = f"/api/lessons/{lesson['id']}"

    only_start = await school.patch(world.anna, url, {"starts_at": when(FUTURE, 1).isoformat()})
    nothing = await school.patch(world.anna, url, {})
    extra = await school.patch(world.anna, url, {"feedback": "x"})
    backwards = await school.patch(
        world.anna,
        url,
        {
            "starts_at": when(FUTURE, 1, 12).isoformat(),
            "ends_at": when(FUTURE, 1, 11).isoformat(),
        },
    )

    assert {r.status_code for r in (only_start, nothing, extra, backwards)} == {422}


async def test_only_the_admin_substitutes_a_teacher(world: World, school: School) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(FUTURE))
    url = f"/api/lessons/{lesson['id']}"

    by_teacher = await school.patch(world.anna, url, {"teacher_id": world.olga.id})
    to_self = await school.patch(world.anna, url, {"teacher_id": world.anna.id})
    by_admin = await school.patch(world.admin, url, {"teacher_id": world.olga.id})
    gone = await school.patch(world.anna, url, {"teacher_id": world.anna.id})
    olga_back = await school.patch(world.olga, url, {"teacher_id": world.anna.id})

    assert (by_teacher.status_code, by_teacher.json()["data"]) == (403, {"code": "forbidden"})
    assert to_self.status_code == 200
    assert by_admin.status_code == 200
    assert by_admin.json()["teacher"]["id"] == world.olga.id
    assert gone.status_code == 404  # it is Olga's now
    assert olga_back.status_code == 403


async def test_a_substitute_cannot_be_a_student_or_unknown(world: World, school: School) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(FUTURE))
    url = f"/api/lessons/{lesson['id']}"

    student = await school.patch(world.admin, url, {"teacher_id": world.bob.id})
    unknown = await school.patch(world.admin, url, {"teacher_id": 999999})

    assert (student.status_code, student.json()["data"]) == (409, {"code": "wrong_role"})
    assert (unknown.status_code, unknown.json()["data"]) == (404, {"code": "person_not_found"})


@pytest.mark.parametrize("closing", ["cancel", "conduct"])
async def test_a_lesson_that_is_not_planned_cannot_be_moved(
    world: World, school: School, closing: str
) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))
    await (school.cancel(world.anna, lesson) if closing == "cancel" else school.conduct(world.anna, lesson))

    response = await school.patch(
        world.anna,
        f"/api/lessons/{lesson['id']}",
        {
            "starts_at": when(FUTURE).isoformat(),
            "ends_at": when(FUTURE, 0, 11).isoformat(),
        },
    )

    assert response.status_code == 409
    assert response.json()["data"] == {"code": "lesson_closed"}


# --- Another teacher's lesson is no lesson at all ---


def _requests(lesson_id: int) -> list[tuple[str, str, dict[str, Any] | None]]:
    url = f"/api/lessons/{lesson_id}"
    return [
        (
            "PATCH",
            url,
            {"starts_at": when(FUTURE, 40).isoformat(), "ends_at": when(FUTURE, 40, 11).isoformat()},
        ),
        ("PATCH", url, {"teacher_id": 1}),
        ("POST", f"{url}/cancel", {"scope": "one"}),
        ("POST", f"{url}/cancel", {"scope": "following"}),
        ("POST", f"{url}/conduct", None),
        ("PUT", f"{url}/feedback", {"feedback": "fine", "participants": []}),
    ]


@pytest.mark.parametrize("state", ["planned", "started", "cancelled", "conducted"])
async def test_another_teachers_lesson_answers_like_one_that_does_not_exist(
    world: World,
    school: School,
    state: str,
) -> None:
    starts = when(FUTURE, 0, 10) if state == "planned" else when(PAST, 0, 10)
    foreign = await school.lesson(world.olga, world.beta["id"], starts)
    if state == "cancelled":
        await school.cancel(world.olga, foreign)
    if state == "conducted":
        await school.conduct(world.olga, foreign)

    for (method, url, body), (_, ghost_url, _) in zip(
        _requests(foreign["id"]), _requests(999999), strict=True
    ):
        headers = school.headers(world.anna)
        seen = await school.client.request(method, url, json=body, headers=headers)
        ghost = await school.client.request(method, ghost_url, json=body, headers=headers)

        assert seen.status_code == ghost.status_code == 404, f"{method} {url}"
        assert seen.json() == ghost.json() == NOT_FOUND, f"{method} {url}"


async def test_a_lesson_of_the_group_that_went_to_a_substitute_is_the_substitutes(
    world: World, school: School
) -> None:
    lesson = await school.lesson(world.admin, world.alpha["id"], when(FUTURE), teacher_id=world.olga.id)

    by_group_teacher = await school.post(world.anna, f"/api/lessons/{lesson['id']}/cancel", {"scope": "one"})
    by_substitute = await school.cancel(world.olga, lesson)

    assert by_group_teacher.json() == NOT_FOUND
    assert by_substitute[0]["status"] == "cancelled"


# --- Cancelling ---


async def test_a_teacher_cancels_one_lesson(world: World, school: School) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(FUTURE))

    changed = await school.cancel(world.anna, lesson)

    assert [(x["id"], x["status"]) for x in changed] == [(lesson["id"], "cancelled")]
    assert [x["status"] for x in await school.future_calendar(world.anna)] == ["cancelled"]


async def test_a_lesson_is_cancelled_only_once_and_only_if_planned(world: World, school: School) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))
    done = await school.lesson(world.anna, world.alpha["id"], when(PAST, 1))
    await school.cancel(world.anna, lesson)
    await school.conduct(world.anna, done)

    for closed in (lesson, done):
        response = await school.post(world.anna, f"/api/lessons/{closed['id']}/cancel", {"scope": "one"})
        assert response.status_code == 409
        assert response.json()["data"] == {"code": "lesson_closed"}


@pytest.mark.parametrize("body", [{}, {"scope": "all"}, {"scope": "one", "x": 1}])
async def test_a_cancel_needs_a_known_scope(world: World, school: School, body: dict[str, Any]) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(FUTURE))

    response = await school.post(world.anna, f"/api/lessons/{lesson['id']}/cancel", body)

    assert response.status_code == 422


async def test_cancelling_the_following_lessons_of_a_series_leaves_the_earlier_ones(
    world: World, school: School
) -> None:
    series = await school.lessons(
        world.anna,
        world.alpha["id"],
        when(FUTURE),
        repeat={
            "weekdays": [0],
            "until": "2040-03-26",
            "timezone": "UTC",
        },
    )
    assert len(series) == 4

    changed = await school.cancel(world.anna, series[1], "following")

    assert [x["id"] for x in changed] == [x["id"] for x in series[1:]]
    statuses = [x["status"] for x in await school.future_calendar(world.anna)]
    assert statuses == ["planned", "cancelled", "cancelled", "cancelled"]


async def test_following_cancels_of_a_teacher_touch_only_his_own_lessons(
    world: World, school: School
) -> None:
    series = await school.lessons(
        world.anna,
        world.alpha["id"],
        when(FUTURE),
        repeat={
            "weekdays": [0],
            "until": "2040-03-26",
            "timezone": "UTC",
        },
    )
    await school.patch(world.admin, f"/api/lessons/{series[2]['id']}", {"teacher_id": world.olga.id})

    changed = await school.cancel(world.anna, series[0], "following")

    assert [x["id"] for x in changed] == [series[0]["id"], series[1]["id"], series[3]["id"]]
    assert [x["status"] for x in await school.future_calendar(world.olga)] == ["planned"]
    # the substitute cannot reach the lessons of the others either
    changed = await school.cancel(world.olga, series[2], "following")
    assert [x["id"] for x in changed] == [series[2]["id"]]


async def test_the_admin_cancels_the_following_lessons_of_everybody_but_not_the_conducted_ones(
    world: World,
    school: School,
) -> None:
    series = await school.lessons(
        world.anna,
        world.alpha["id"],
        when(PAST),
        repeat={
            "weekdays": [0],
            "until": "2021-03-22",
            "timezone": "UTC",
        },
    )
    await school.patch(world.admin, f"/api/lessons/{series[1]['id']}", {"teacher_id": world.olga.id})
    await school.conduct(world.anna, series[2])

    changed = await school.cancel(world.admin, series[0], "following")

    assert [x["id"] for x in changed] == [series[0]["id"], series[1]["id"], series[3]["id"]]
    statuses = {x["id"]: x["status"] for x in await school.calendar(world.admin)}
    assert statuses[series[2]["id"]] == "conducted"


# --- Conducting ---


async def test_a_lesson_is_conducted_only_after_it_started(world: World, school: School) -> None:
    future = await school.lesson(world.anna, world.alpha["id"], when(FUTURE))
    past = await school.lesson(world.anna, world.alpha["id"], when(PAST))

    early = await school.post(world.anna, f"/api/lessons/{future['id']}/conduct")
    done = await school.post(world.anna, f"/api/lessons/{past['id']}/conduct")
    again = await school.post(world.anna, f"/api/lessons/{past['id']}/conduct")

    assert (early.status_code, early.json()["data"]) == (409, {"code": "lesson_not_started"})
    assert done.status_code == 200
    assert (done.json()["status"], done.json()["id"]) == ("conducted", past["id"])
    assert (again.status_code, again.json()["data"]) == (409, {"code": "lesson_closed"})


async def test_a_cancelled_lesson_cannot_be_conducted(world: World, school: School) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))
    await school.cancel(world.anna, lesson)

    response = await school.post(world.anna, f"/api/lessons/{lesson['id']}/conduct")

    assert (response.status_code, response.json()["data"]) == (409, {"code": "lesson_closed"})


async def test_conducting_freezes_the_participants_while_the_group_changes_later(
    world: World, school: School
) -> None:
    eve = await school.person("eve")
    conducted = await school.lesson(world.anna, world.alpha["id"], when(PAST))
    planned = await school.lesson(world.anna, world.alpha["id"], when(FUTURE))
    await school.conduct(world.anna, conducted)

    changed = await school.patch(
        world.admin, f"/api/groups/{world.alpha['id']}", {"member_ids": [world.cat.id, eve.id]}
    )
    await school.change(world.bob, is_active=False, role="teacher", name="Bob the Great")

    assert changed.status_code == 200
    lessons = {x["id"]: x for x in await school.calendar(world.admin)} | {
        x["id"]: x for x in await school.future_calendar(world.admin)
    }
    assert [p["username"] for p in lessons[conducted["id"]]["participants"]] == ["bob", "cat"]
    assert [p["username"] for p in lessons[planned["id"]]["participants"]] == ["cat", "eve"]
    assert lessons[conducted["id"]]["participants"][0]["name"] == "Bob the Great"


# --- Feedback ---


async def _conducted(world: World, school: School) -> dict[str, Any]:
    return await school.conduct(world.anna, await school.lesson(world.anna, world.alpha["id"], when(PAST)))


async def test_feedback_is_saved_on_a_conducted_lesson_for_the_lesson_and_its_participants(
    world: World,
    school: School,
) -> None:
    lesson = await _conducted(world, school)

    response = await school.client.put(
        f"/api/lessons/{lesson['id']}/feedback",
        json={
            "feedback": "Good lesson <b>bold</b>",
            "participants": [{"student_id": world.bob.id, "feedback": "Fast"}],
        },
        headers=school.headers(world.anna),
    )

    assert response.status_code == 200
    saved = response.json()
    assert set(saved) == LESSON_FIELDS
    assert saved["feedback"] == "Good lesson <b>bold</b>"
    assert [(p["username"], p["feedback"]) for p in saved["participants"]] == [("bob", "Fast"), ("cat", "")]
    listed = (await school.calendar(world.anna))[0]
    assert listed["feedback"] == "Good lesson <b>bold</b>"
    assert [p["feedback"] for p in listed["participants"]] == ["Fast", ""]


async def test_a_lesson_says_whether_the_students_read_its_feedback(world: World, school: School) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))
    assert lesson["feedback_shared"] is False

    conducted = await school.conduct(world.anna, lesson)
    assert conducted["feedback_shared"] is False

    saved = await school.client.put(
        f"/api/lessons/{lesson['id']}/feedback",
        json={"feedback": "", "participants": []},
        headers=school.headers(world.anna),
    )

    assert saved.json()["feedback_shared"] is True
    assert (await school.calendar(world.anna))[0]["feedback_shared"] is True


async def test_only_a_conducted_lesson_has_its_feedback_shared(
    world: World,
    school: School,
    session: AsyncSession,
) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))
    await session.execute(
        update(LessonModel).where(LessonModel.id == lesson["id"]).values(feedback_shared=True)
    )
    await session.commit()

    assert (await school.calendar(world.anna))[0]["feedback_shared"] is False


async def test_saving_feedback_again_replaces_what_was_there(world: World, school: School) -> None:
    lesson = await _conducted(world, school)
    url, headers = f"/api/lessons/{lesson['id']}/feedback", school.headers(world.anna)
    await school.client.put(
        url,
        json={"feedback": "one", "participants": [{"student_id": world.bob.id, "feedback": "a"}]},
        headers=headers,
    )

    response = await school.client.put(
        url,
        json={"feedback": "", "participants": [{"student_id": world.cat.id, "feedback": "b"}]},
        headers=headers,
    )

    assert response.status_code == 200
    assert response.json()["feedback"] == ""
    assert [p["feedback"] for p in response.json()["participants"]] == ["", "b"]


@pytest.mark.parametrize("state", ["planned", "cancelled"])
async def test_feedback_only_on_a_conducted_lesson(world: World, school: School, state: str) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))
    if state == "cancelled":
        await school.cancel(world.anna, lesson)

    response = await school.client.put(
        f"/api/lessons/{lesson['id']}/feedback",
        json={"feedback": "x", "participants": []},
        headers=school.headers(world.anna),
    )

    assert (response.status_code, response.json()["data"]) == (409, {"code": "lesson_not_conducted"})


async def test_feedback_names_only_participants_of_the_lesson(world: World, school: School) -> None:
    lesson = await _conducted(world, school)
    url, headers = f"/api/lessons/{lesson['id']}/feedback", school.headers(world.anna)

    outsider = await school.client.put(
        url,
        json={"feedback": "", "participants": [{"student_id": world.dan.id, "feedback": "x"}]},
        headers=headers,
    )
    ghost = await school.client.put(
        url, json={"feedback": "", "participants": [{"student_id": 999999, "feedback": "x"}]}, headers=headers
    )

    assert outsider.status_code == ghost.status_code == 404
    assert outsider.json() == ghost.json()
    assert outsider.json()["data"] == {"code": "person_not_found"}
    assert (await school.calendar(world.anna))[0]["feedback"] == ""


@pytest.mark.parametrize(
    "body",
    [
        {"feedback": "x" * 4001, "participants": []},
        {"feedback": "", "participants": [{"student_id": 1, "feedback": "x" * 4001}]},
        {
            "feedback": "",
            "participants": [{"student_id": 1, "feedback": ""}, {"student_id": 1, "feedback": "twice"}],
        },
        {"feedback": "", "participants": [{"student_id": 1}]},
        {"participants": []},
        {"feedback": "", "participants": [], "status": "planned"},
    ],
)
async def test_bad_feedback_is_refused(world: World, school: School, body: dict[str, Any]) -> None:
    lesson = await _conducted(world, school)

    response = await school.client.put(
        f"/api/lessons/{lesson['id']}/feedback", json=body, headers=school.headers(world.anna)
    )

    assert response.status_code == 422


async def test_feedback_of_4000_characters_is_fine(world: World, school: School) -> None:
    lesson = await _conducted(world, school)

    response = await school.client.put(
        f"/api/lessons/{lesson['id']}/feedback",
        json={"feedback": "я" * 4000, "participants": []},
        headers=school.headers(world.anna),
    )

    assert response.status_code == 200
    assert response.json()["feedback"] == "я" * 4000


async def test_feedback_still_works_when_the_group_has_lost_its_students(
    world: World, school: School
) -> None:
    lesson = await _conducted(world, school)
    emptied = await school.patch(world.admin, f"/api/groups/{world.alpha['id']}", {"member_ids": []})

    response = await school.client.put(
        f"/api/lessons/{lesson['id']}/feedback",
        json={"feedback": "still here", "participants": [{"student_id": world.cat.id, "feedback": "ok"}]},
        headers=school.headers(world.anna),
    )

    assert emptied.status_code == 200
    assert response.status_code == 200
    assert [(p["username"], p["feedback"]) for p in response.json()["participants"]] == [
        ("bob", ""),
        ("cat", "ok"),
    ]


async def test_the_admin_writes_feedback_for_any_lesson_but_the_group_teacher_not_for_a_substitute_lesson(
    world: World,
    school: School,
) -> None:
    lesson = await school.lesson(world.admin, world.alpha["id"], when(PAST), teacher_id=world.olga.id)
    await school.conduct(world.olga, lesson)
    url, body = f"/api/lessons/{lesson['id']}/feedback", {"feedback": "ok", "participants": []}

    by_anna = await school.client.put(url, json=body, headers=school.headers(world.anna))
    by_admin = await school.client.put(url, json=body, headers=school.headers(world.admin))

    assert by_anna.json() == NOT_FOUND
    assert by_admin.status_code == 200


async def test_feedback_texts_are_not_logged(
    world: World, school: School, caplog: pytest.LogCaptureFixture
) -> None:
    lesson = await _conducted(world, school)

    with caplog.at_level("DEBUG"):
        await school.client.put(
            f"/api/lessons/{lesson['id']}/feedback",
            json={
                "feedback": "Secret opinion",
                "participants": [{"student_id": world.bob.id, "feedback": "Secret student note"}],
            },
            headers=school.headers(world.anna),
        )

    logged = "\n".join(record.getMessage() for record in caplog.records if record.name.startswith("app"))
    assert str(lesson["id"]) in logged
    assert "Secret" not in logged


# --- Deleting ---


async def test_only_the_admin_deletes_lessons_and_a_teacher_is_refused_before_any_lookup(
    world: World,
    school: School,
) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(FUTURE))

    own = await school.client.delete(f"/api/lessons/{lesson['id']}", headers=school.headers(world.anna))
    ghost = await school.client.delete("/api/lessons/999999", headers=school.headers(world.anna))
    deleted = await school.client.delete(f"/api/lessons/{lesson['id']}", headers=school.headers(world.admin))
    again = await school.client.delete(f"/api/lessons/{lesson['id']}", headers=school.headers(world.admin))

    assert own.status_code == ghost.status_code == 403
    assert own.json() == ghost.json()
    assert deleted.status_code == 204
    assert (again.status_code, again.json()) == (404, NOT_FOUND)
    assert await school.future_calendar(world.admin) == []


async def test_deleting_the_following_lessons_keeps_the_conducted_ones_and_the_earlier_ones(
    world: World,
    school: School,
    session: AsyncSession,
) -> None:
    series = await school.lessons(
        world.anna,
        world.alpha["id"],
        when(PAST),
        repeat={
            "weekdays": [0],
            "until": "2021-03-22",
            "timezone": "UTC",
        },
    )
    await school.conduct(world.anna, series[2])
    await school.conduct(world.anna, series[1])

    response = await school.client.delete(
        f"/api/lessons/{series[1]['id']}",
        params={"scope": "following"},
        headers=school.headers(world.admin),
    )

    assert response.status_code == 204
    assert [x["id"] for x in await school.calendar(world.admin)] == [series[0]["id"], series[2]["id"]]
    left = (await session.execute(text("SELECT lesson_id FROM lesson_participants"))).scalars().all()
    assert set(left) == {series[2]["id"]}


async def test_the_admin_may_delete_a_conducted_lesson_alone_and_its_participants_go(
    world: World,
    school: School,
    session: AsyncSession,
) -> None:
    lesson = await _conducted(world, school)

    response = await school.client.delete(f"/api/lessons/{lesson['id']}", headers=school.headers(world.admin))

    assert response.status_code == 204
    assert (await session.execute(text("SELECT count(*) FROM lesson_participants"))).scalar_one() == 0


async def test_a_bad_scope_of_a_delete_is_refused(world: World, school: School) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(FUTURE))

    response = await school.client.delete(
        f"/api/lessons/{lesson['id']}",
        params={"scope": "everything"},
        headers=school.headers(world.admin),
    )

    assert response.status_code == 422


async def test_deleting_lessons_is_logged_without_names(
    world: World,
    school: School,
    caplog: pytest.LogCaptureFixture,
) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(FUTURE))

    with caplog.at_level("INFO"):
        await school.client.delete(f"/api/lessons/{lesson['id']}", headers=school.headers(world.admin))

    logged = "\n".join(
        record.getMessage() for record in caplog.records if record.name.startswith("app.modules")
    )
    assert str(lesson["id"]) in logged
    assert str(world.admin.id) in logged
    assert "Annie" not in logged
    assert "Alpha" not in logged


# --- Groups and roles that hold lessons ---


async def test_a_group_with_lessons_cannot_be_deleted_even_if_they_are_all_cancelled(
    world: World, school: School
) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(FUTURE))
    await school.cancel(world.anna, lesson)
    url = f"/api/groups/{world.alpha['id']}"

    refused = await school.client.delete(url, headers=school.headers(world.admin))
    await school.client.delete(f"/api/lessons/{lesson['id']}", headers=school.headers(world.admin))
    allowed = await school.client.delete(url, headers=school.headers(world.admin))

    assert (refused.status_code, refused.json()["data"]) == (409, {"code": "group_has_lessons"})
    assert allowed.status_code == 204


async def test_a_teacher_with_planned_lessons_that_have_not_ended_keeps_the_role(
    world: World, school: School
) -> None:
    lena = await school.person("lena", "teacher")
    one = await school.lesson(world.admin, world.alpha["id"], when(FUTURE, 0), teacher_id=lena.id)
    await school.lesson(world.admin, world.alpha["id"], when(FUTURE, 1), teacher_id=lena.id)

    refused = await school.patch(world.admin, f"/api/people/{lena.id}", {"role": "student"})
    await school.cancel(lena, one)
    still = await school.patch(world.admin, f"/api/people/{lena.id}", {"role": "student"})

    assert refused.status_code == still.status_code == 409
    assert refused.json()["data"] == {"code": "role_in_use", "groups": [], "lessons": 2}
    assert still.json()["data"] == {"code": "role_in_use", "groups": [], "lessons": 1}


async def test_lessons_that_ended_cancelled_or_conducted_do_not_hold_the_role(
    world: World, school: School
) -> None:
    lena = await school.person("lena", "teacher")
    ended = await school.lesson(world.admin, world.alpha["id"], when(PAST, 0), teacher_id=lena.id)
    conducted = await school.lesson(world.admin, world.alpha["id"], when(PAST, 7), teacher_id=lena.id)
    cancelled = await school.lesson(world.admin, world.alpha["id"], when(FUTURE, 0), teacher_id=lena.id)
    await school.conduct(lena, conducted)
    await school.cancel(lena, cancelled)

    response = await school.patch(world.admin, f"/api/people/{lena.id}", {"role": "student"})

    assert ended["status"] == "planned"
    assert response.status_code == 200
    assert response.json()["role"] == "student"


# --- Storage ---


def test_the_migration_makes_the_lesson_tables(tmp_path: Path) -> None:
    db = tmp_path / "lessons.db"
    config = Config(str(ROOT / "alembic.ini"))
    config.set_main_option("script_location", str(ROOT / "migrations"))
    config.set_main_option("sqlalchemy.url", f"sqlite+aiosqlite:///{db.as_posix()}")

    command.upgrade(config, "head")

    engine = create_engine(f"sqlite:///{db.as_posix()}")
    try:
        inspector = inspect(engine)
        assert {"lessons", "lesson_participants"} <= set(inspector.get_table_names())
        assert {c["name"] for c in inspector.get_columns("lessons")} == {
            "id",
            "group_id",
            "teacher_id",
            "starts_at",
            "ends_at",
            "series_id",
            "status",
            "feedback",
            "feedback_shared",
            "participants_fixed",
            "kind",
            "created_at",
        }
        assert {c["name"] for c in inspector.get_columns("lesson_participants")} == {
            "lesson_id",
            "student_id",
            "feedback",
            "attended",
        }
        assert {tuple(i["column_names"]) for i in inspector.get_indexes("lessons")} == {
            ("group_id",),
            ("teacher_id", "starts_at"),
            ("series_id",),
        }
    finally:
        engine.dispose()
    command.downgrade(config, "b41c7e29d6f0")
    engine = create_engine(f"sqlite:///{db.as_posix()}")
    try:
        assert not {"lessons", "lesson_participants"} & set(inspect(engine).get_table_names())
    finally:
        engine.dispose()


def test_times_are_stored_in_utc_and_read_back_aware() -> None:
    from datetime import UTC, datetime, timezone

    types = importlib.import_module("app.core.db.types")
    column = types.UtcDateTime()
    plus_three = timezone(timedelta(hours=3))

    stored = column.process_bind_param(datetime(2040, 3, 5, 13, 0, tzinfo=plus_three), None)
    read = column.process_result_value(datetime(2040, 3, 5, 10, 0), None)

    assert stored == datetime(2040, 3, 5, 10, 0, tzinfo=UTC)
    assert read == datetime(2040, 3, 5, 10, 0, tzinfo=UTC)
    assert read.tzinfo is not None
    with pytest.raises(ValueError):
        column.process_bind_param(datetime(2040, 3, 5, 10, 0), None)
