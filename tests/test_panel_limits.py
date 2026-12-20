"""The panel refuses ids and dates outside what the database and the calendar can hold, with 422 instead of a crash."""

from typing import Any

import pytest

from tests.panel import FUTURE, School, World, school, when, world  # noqa: F401  (the fixtures)

BIG = 2**31
"""The first id a PostgreSQL INTEGER cannot hold."""

HOUR_AT_THE_EXTREMES = [
    ("0001-01-01T00:00:00+14:00", "0001-01-01T01:00:00+14:00"),
    ("0001-01-01T10:00:00Z", "0001-01-01T11:00:00Z"),
    ("1999-12-31T10:00:00Z", "1999-12-31T11:00:00Z"),
    ("2100-01-01T10:00:00Z", "2100-01-01T11:00:00Z"),
    ("9999-12-31T22:00:00-14:00", "9999-12-31T23:00:00-14:00"),
    ("9999-12-31T10:00:00Z", "9999-12-31T11:00:00Z"),
]
"""Lessons of one hour, so the only thing wrong with them is where they lie."""


@pytest.mark.parametrize(("starts", "ends"), HOUR_AT_THE_EXTREMES)
async def test_extreme_times_of_a_lesson_are_422(
    world: World, school: School, starts: str, ends: str
) -> None:
    body = {"group_id": world.alpha["id"], "starts_at": starts, "ends_at": ends}

    response = await school.post(world.admin, "/api/lessons", body)

    assert response.status_code == 422


@pytest.mark.parametrize(("starts", "ends"), HOUR_AT_THE_EXTREMES)
async def test_extreme_times_of_a_move_are_422(world: World, school: School, starts: str, ends: str) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(FUTURE))

    response = await school.patch(
        world.anna, f"/api/lessons/{lesson['id']}", {"starts_at": starts, "ends_at": ends}
    )

    assert response.status_code == 422


@pytest.mark.parametrize(("starts", "ends"), HOUR_AT_THE_EXTREMES)
async def test_extreme_times_of_a_range_are_422(world: World, school: School, starts: str, ends: str) -> None:
    response = await school.client.get(
        "/api/lessons",
        params={"from": starts, "to": ends},
        headers=school.headers(world.admin),
    )

    assert response.status_code == 422


@pytest.mark.parametrize(
    ("start", "until"),
    [
        ("9999-12-31T10:00:00Z", "9999-12-31"),
        ("0001-01-01T10:00:00Z", "0001-01-02"),
        ("1999-12-30T10:00:00Z", "2000-01-02"),
        ("2099-12-30T10:00:00Z", "2100-01-02"),
    ],
)
async def test_extreme_end_of_a_series_is_422(world: World, school: School, start: str, until: str) -> None:
    end = start.replace("10:00:00", "11:00:00")
    body = {
        "group_id": world.alpha["id"],
        "starts_at": start,
        "ends_at": end,
        "repeat": {"weekdays": [0, 1, 2, 3, 4, 5, 6], "until": until, "timezone": "UTC"},
    }

    response = await school.post(world.admin, "/api/lessons", body)

    assert response.status_code == 422


async def test_a_lesson_inside_the_range_is_fine(world: World, school: School) -> None:
    lessons = await school.lessons(
        world.admin,
        world.alpha["id"],
        when(FUTURE),
        repeat={
            "weekdays": [0],
            "until": "2040-03-12",
            "timezone": "UTC",
        },
    )
    far = await school.post(
        world.admin,
        "/api/lessons",
        {
            "group_id": world.alpha["id"],
            "starts_at": "2099-12-31T10:00:00Z",
            "ends_at": "2099-12-31T11:00:00Z",
        },
    )

    assert len(lessons) == 2
    assert far.status_code == 201
    # the feature is not there before: the limits are checked against the real answers above
    assert (
        await school.post(
            world.admin,
            "/api/lessons",
            {
                "group_id": world.alpha["id"],
                "starts_at": "2100-01-01T10:00:00Z",
                "ends_at": "2100-01-01T11:00:00Z",
            },
        )
    ).status_code == 422


def _id_requests(world: World) -> list[tuple[str, str, Any, dict[str, Any] | None]]:
    group, lesson = world.alpha["id"], 1
    window = {"from": "2040-03-05T00:00:00Z", "to": "2040-03-06T00:00:00Z"}
    new_lesson = {"starts_at": "2040-03-05T10:00:00Z", "ends_at": "2040-03-05T11:00:00Z"}
    return [
        ("PATCH", f"/api/people/{BIG}", None, {"name": "x"}),
        ("PATCH", f"/api/groups/{BIG}", None, {"name": "x"}),
        ("DELETE", f"/api/groups/{BIG}", None, None),
        ("PATCH", f"/api/lessons/{BIG}", None, {"teacher_id": 1}),
        ("POST", f"/api/lessons/{BIG}/cancel", None, {"scope": "one"}),
        ("POST", f"/api/lessons/{BIG}/conduct", None, None),
        ("PUT", f"/api/lessons/{BIG}/feedback", None, {"feedback": "", "participants": []}),
        ("DELETE", f"/api/lessons/{BIG}", None, None),
        ("GET", "/api/lessons", window | {"teacher_id": BIG}, None),
        ("POST", "/api/groups", None, {"name": "N", "teacher_id": BIG, "member_ids": []}),
        ("POST", "/api/groups", None, {"name": "N", "teacher_id": 1, "member_ids": [BIG]}),
        ("PATCH", f"/api/groups/{group}", None, {"teacher_id": BIG}),
        ("PATCH", f"/api/groups/{group}", None, {"member_ids": [BIG]}),
        ("POST", "/api/lessons", None, {"group_id": BIG} | new_lesson),
        ("POST", "/api/lessons", None, {"group_id": group, "teacher_id": BIG} | new_lesson),
        ("PATCH", f"/api/lessons/{lesson}", None, {"teacher_id": BIG}),
        (
            "PUT",
            f"/api/lessons/{lesson}/feedback",
            None,
            {"feedback": "", "participants": [{"student_id": BIG, "feedback": ""}]},
        ),
    ]


@pytest.mark.parametrize("index", range(17))
async def test_an_id_that_the_database_cannot_hold_is_422(world: World, school: School, index: int) -> None:
    await school.lesson(world.anna, world.alpha["id"], when(FUTURE))
    method, url, params, body = _id_requests(world)[index]

    response = await school.client.request(
        method, url, params=params, json=body, headers=school.headers(world.admin)
    )

    assert response.status_code == 422, f"{method} {url} {body}"
