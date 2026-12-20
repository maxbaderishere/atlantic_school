"""Overlaps: a teacher and a student are never in two lessons at once; series; groups that change under lessons."""

from datetime import datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo

import pytest

from tests.panel import FUTURE, PAST, School, World, school, when, world  # noqa: F401  (the fixtures)

CONFLICT_KEYS = {"who", "person", "starts_at", "ends_at"}


def conflicts_of(response_json: dict[str, Any]) -> list[dict[str, Any]]:
    assert response_json["data"]["code"] == "schedule_conflict"
    return response_json["data"]["conflicts"]


# --- One lesson against the others ---


async def test_lessons_back_to_back_do_not_overlap_but_a_minute_does(world: World, school: School) -> None:
    await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 10))

    after = await school.lessons(world.anna, world.alpha["id"], when(FUTURE, 0, 11))
    before = await school.lessons(world.anna, world.alpha["id"], when(FUTURE, 0, 9))
    inside = await school.lessons(world.anna, world.alpha["id"], when(FUTURE, 0, 10, 59), expect=409)
    over_the_start = await school.lessons(world.anna, world.alpha["id"], when(FUTURE, 0, 9, 1), expect=409)

    assert after and before
    assert conflicts_of(inside) and conflicts_of(over_the_start)


async def test_the_busy_teacher_is_named_with_the_time_of_the_existing_lesson_only(
    world: World, school: School
) -> None:
    await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 10))
    other_group = await school.group(world.admin, "Gamma", world.anna)

    response = await school.lessons(world.anna, other_group["id"], when(FUTURE, 0, 10, 30), expect=409)

    [busy] = conflicts_of(response)
    assert set(busy) == CONFLICT_KEYS
    assert busy["who"] == "teacher"
    assert busy["person"] == {"id": world.anna.id, "name": None, "mc_nick": "Annie", "username": "anna"}
    assert (busy["starts_at"], busy["ends_at"]) == ("2040-03-05T10:00:00Z", "2040-03-05T11:00:00Z")
    assert "Alpha" not in str(response)


async def test_a_student_of_two_teachers_cannot_be_in_two_lessons_and_the_answer_does_not_say_whose(
    world: World,
    school: School,
) -> None:
    await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 10))
    shared = await school.group(world.admin, "Shared", world.olga, [world.bob])

    response = await school.lessons(world.olga, shared["id"], when(FUTURE, 0, 10, 30), expect=409)

    [busy] = conflicts_of(response)
    assert busy["who"] == "student"
    assert busy["person"]["username"] == "bob"
    assert (busy["starts_at"], busy["ends_at"]) == ("2040-03-05T10:00:00Z", "2040-03-05T11:00:00Z")
    text = str(response["data"])
    for secret in ("anna", "Annie", "Alpha", "cat", "Cat"):
        assert secret not in text
    assert set(response["data"]) == {"code", "conflicts"}


async def test_every_busy_student_is_listed_once_for_the_lesson_that_makes_him_busy(
    world: World, school: School
) -> None:
    await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 10))
    both = await school.group(world.admin, "Both", world.olga, [world.bob, world.cat, world.dan])

    response = await school.lessons(world.olga, both["id"], when(FUTURE, 0, 10), expect=409)

    assert [(c["who"], c["person"]["username"]) for c in conflicts_of(response)] == [
        ("student", "bob"),
        ("student", "cat"),
    ]


async def test_a_cancelled_lesson_does_not_block_anybody(world: World, school: School) -> None:
    mine = await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 10))
    shared = await school.group(world.admin, "Shared", world.olga, [world.bob])
    await school.cancel(world.anna, mine)

    gamma = await school.group(world.admin, "Gamma", world.anna)
    again = await school.lessons(world.anna, gamma["id"], when(FUTURE, 0, 10))  # the teacher is free again
    other = await school.lessons(world.olga, shared["id"], when(FUTURE, 0, 10))  # and so is the student

    assert again and other


async def test_a_conducted_lesson_blocks_its_recorded_participants_not_the_current_members(
    world: World,
    school: School,
) -> None:
    eve = await school.person("eve")
    conducted = await school.lesson(world.anna, world.alpha["id"], when(PAST, 0, 10))
    await school.conduct(world.anna, conducted)
    await school.patch(world.admin, f"/api/groups/{world.alpha['id']}", {"member_ids": [eve.id]})
    for_bob = await school.group(world.admin, "ForBob", world.olga, [world.bob])
    for_eve = await school.group(world.admin, "ForEve", world.olga, [eve])

    bob_busy = await school.lessons(world.olga, for_bob["id"], when(PAST, 0, 10, 30), expect=409)
    eve_free = await school.lessons(world.olga, for_eve["id"], when(PAST, 0, 10, 30))
    teacher_busy = await school.lessons(world.anna, world.alpha["id"], when(PAST, 0, 9, 15), expect=409)

    assert [c["person"]["username"] for c in conflicts_of(bob_busy)] == ["bob"]
    assert eve_free
    assert [c["who"] for c in conflicts_of(teacher_busy)] == ["teacher"]


async def test_a_planned_lesson_follows_the_current_members(world: World, school: School) -> None:
    await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 10))
    shared = await school.group(world.admin, "Shared", world.olga, [world.bob])
    await school.patch(
        world.admin, f"/api/groups/{world.alpha['id']}", {"member_ids": [world.cat.id]}
    )  # bob leaves

    response = await school.lessons(world.olga, shared["id"], when(FUTURE, 0, 10, 30))

    assert response


async def test_the_admin_who_teaches_is_busy_as_a_teacher(world: World, school: School) -> None:
    mine = await school.group(world.admin, "Mine", world.admin)
    await school.lesson(world.admin, mine["id"], when(FUTURE, 0, 10))

    response = await school.lessons(world.admin, mine["id"], when(FUTURE, 0, 10, 30), expect=409)

    assert [c["person"]["username"] for c in conflicts_of(response)] == ["boss"]


# --- Moving and substituting ---


async def test_a_lesson_never_conflicts_with_itself_but_with_others(world: World, school: School) -> None:
    first = await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 10))
    second = await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 12))
    url = f"/api/lessons/{second['id']}"

    into_first = await school.patch(
        world.anna,
        url,
        {
            "starts_at": when(FUTURE, 0, 10, 30).isoformat(),
            "ends_at": when(FUTURE, 0, 11, 30).isoformat(),
        },
    )
    over_itself = await school.patch(
        world.anna,
        url,
        {
            "starts_at": when(FUTURE, 0, 12, 30).isoformat(),
            "ends_at": when(FUTURE, 0, 13, 30).isoformat(),
        },
    )

    assert first["id"]
    assert into_first.status_code == 409
    assert [(c["who"], c["person"]["username"], c["starts_at"]) for c in conflicts_of(into_first.json())] == [
        ("teacher", "anna", "2040-03-05T10:00:00Z"),
        ("student", "bob", "2040-03-05T10:00:00Z"),
        ("student", "cat", "2040-03-05T10:00:00Z"),
    ]
    assert over_itself.status_code == 200
    assert over_itself.json()["starts_at"] == "2040-03-05T12:30:00Z"
    assert (await school.future_calendar(world.anna))[1]["starts_at"] == "2040-03-05T12:30:00Z"


async def test_a_refused_move_changes_nothing(world: World, school: School) -> None:
    await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 10))
    second = await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 12))

    response = await school.patch(
        world.anna,
        f"/api/lessons/{second['id']}",
        {
            "starts_at": when(FUTURE, 0, 10, 30).isoformat(),
            "ends_at": when(FUTURE, 0, 11, 30).isoformat(),
        },
    )

    assert response.status_code == 409
    assert [x["starts_at"] for x in await school.future_calendar(world.anna)] == [
        "2040-03-05T10:00:00Z",
        "2040-03-05T12:00:00Z",
    ]


async def test_a_substitute_who_is_busy_blocks_the_substitution(world: World, school: School) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 10))
    await school.lesson(world.olga, world.beta["id"], when(FUTURE, 0, 10, 30))
    url = f"/api/lessons/{lesson['id']}"

    busy = await school.patch(world.admin, url, {"teacher_id": world.olga.id})
    await school.patch(
        world.admin,
        url,
        {
            "starts_at": when(FUTURE, 0, 12).isoformat(),
            "ends_at": when(FUTURE, 0, 13).isoformat(),
        },
    )
    free = await school.patch(world.admin, url, {"teacher_id": world.olga.id})

    assert busy.status_code == 409
    assert [(c["who"], c["person"]["username"]) for c in conflicts_of(busy.json())] == [("teacher", "olga")]
    assert free.status_code == 200
    assert free.json()["teacher"]["id"] == world.olga.id


async def test_a_conflict_of_a_move_does_not_reveal_whose_lesson_it_is(
    world: World,
    school: School,
) -> None:
    shared = await school.group(world.admin, "Shared", world.olga, [world.bob])
    await school.lesson(world.olga, shared["id"], when(FUTURE, 0, 10))
    mine = await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 14))

    response = await school.patch(
        world.anna,
        f"/api/lessons/{mine['id']}",
        {
            "starts_at": when(FUTURE, 0, 10).isoformat(),
            "ends_at": when(FUTURE, 0, 11).isoformat(),
        },
    )

    assert response.status_code == 409
    text = str(response.json())
    for secret in ("olga", "Olly", "Shared"):
        assert secret not in text
    assert all(set(c) == CONFLICT_KEYS for c in conflicts_of(response.json()))


# --- Series ---


async def test_a_series_makes_separate_lessons_with_one_series_id(world: World, school: School) -> None:
    series = await school.lessons(
        world.anna,
        world.alpha["id"],
        when(FUTURE, 0, 10),
        repeat={
            "weekdays": [0, 2],
            "until": "2040-03-14",
            "timezone": "UTC",
        },
    )
    single = await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 20, 10))

    assert [x["starts_at"][:10] for x in series] == ["2040-03-05", "2040-03-07", "2040-03-12", "2040-03-14"]
    assert len({x["id"] for x in series}) == 4
    assert len({x["series_id"] for x in series}) == 1
    assert series[0]["series_id"] is not None
    assert single["series_id"] is None
    assert all(x["ends_at"][10:] == "T11:00:00Z" for x in series)


async def test_the_day_of_the_first_lesson_counts_even_if_its_weekday_is_not_listed_and_until_is_included(
    world: World,
    school: School,
) -> None:
    series = await school.lessons(
        world.anna,
        world.alpha["id"],
        when(FUTURE, 1, 10),
        repeat={  # a Tuesday
            "weekdays": [0],
            "until": "2040-03-12",
            "timezone": "UTC",
        },
    )
    last_day = await school.lessons(
        world.anna,
        world.alpha["id"],
        when(FUTURE, 20, 10),
        repeat={
            "weekdays": [6],
            "until": "2040-03-25",
            "timezone": "UTC",  # the first day, a Sunday, is also the last
        },
    )

    assert [x["starts_at"][:10] for x in series] == ["2040-03-06", "2040-03-12"]
    assert [x["starts_at"][:10] for x in last_day] == ["2040-03-25"]


@pytest.mark.parametrize(
    "repeat",
    [
        {"weekdays": [0], "until": "2040-03-04", "timezone": "UTC"},
        {"weekdays": [0], "until": "2040-03-10", "timezone": "Mars/Olympus"},
        {"weekdays": [0], "until": "2040-03-10", "timezone": ""},
        {"weekdays": [0], "until": "2040-03-10", "timezone": "../../etc/passwd"},
        {"weekdays": [0, 1, 2, 3, 4, 5, 6], "until": "2041-03-05", "timezone": "UTC"},
        {"weekdays": [0], "until": "tomorrow", "timezone": "UTC"},
    ],
)
async def test_a_series_that_cannot_be_laid_out_is_refused(
    world: World, school: School, repeat: dict[str, Any]
) -> None:
    response = await school.post(
        world.anna,
        "/api/lessons",
        {
            "group_id": world.alpha["id"],
            "starts_at": when(FUTURE, 0, 10).isoformat(),
            "ends_at": when(FUTURE, 0, 11).isoformat(),
            "repeat": repeat,
        },
    )

    assert response.status_code == 422
    assert response.json()["data"]["errors"]
    assert await school.future_calendar(world.anna) == []


async def test_a_series_of_exactly_200_lessons_is_fine_and_201_is_not(world: World, school: School) -> None:
    daily = [0, 1, 2, 3, 4, 5, 6]
    too_many = await school.post(
        world.anna,
        "/api/lessons",
        {
            "group_id": world.alpha["id"],
            "starts_at": when(FUTURE).isoformat(),
            "ends_at": when(FUTURE, 0, 11).isoformat(),
            "repeat": {
                "weekdays": daily,
                "until": (FUTURE + timedelta(days=200)).date().isoformat(),
                "timezone": "UTC",
            },
        },
    )
    fine = await school.lessons(
        world.anna,
        world.alpha["id"],
        when(FUTURE),
        repeat={
            "weekdays": daily,
            "until": (FUTURE + timedelta(days=199)).date().isoformat(),
            "timezone": "UTC",
        },
    )

    assert too_many.status_code == 422
    assert len(fine) == 200


@pytest.mark.parametrize(
    ("zone", "local_hour", "first_day", "weekday", "until"),
    [
        ("Europe/Berlin", 10, "2040-03-23", 4, "2040-04-06"),  # the clocks go forward on 25 March 2040
        ("America/New_York", 18, "2040-03-02", 4, "2040-03-16"),  # ... and on 11 March
        ("Europe/Berlin", 10, "2040-10-19", 4, "2040-11-02"),  # ... and back on 28 October
    ],
)
async def test_a_series_keeps_the_wall_clock_time_across_a_change_of_the_clocks(
    world: World,
    school: School,
    zone: str,
    local_hour: int,
    first_day: str,
    weekday: int,
    until: str,
) -> None:
    tz = ZoneInfo(zone)
    first = datetime.fromisoformat(first_day).replace(hour=local_hour, tzinfo=tz)

    series = await school.lessons(
        world.anna,
        world.alpha["id"],
        first.astimezone(ZoneInfo("UTC")),
        repeat={"weekdays": [weekday], "until": until, "timezone": zone},
    )

    starts = [datetime.fromisoformat(x["starts_at"]) for x in series]
    ends = [datetime.fromisoformat(x["ends_at"]) for x in series]
    assert len(series) == 3
    assert [s.astimezone(tz).hour for s in starts] == [local_hour] * 3
    assert [s.astimezone(tz).weekday() for s in starts] == [weekday] * 3
    assert {e - s for s, e in zip(starts, ends, strict=True)} == {timedelta(hours=1)}
    assert len({s.hour for s in starts}) == 2  # in UTC the lesson moved by an hour


async def test_a_series_with_one_conflict_creates_nothing_and_lists_the_conflicts(
    world: World, school: School
) -> None:
    await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 14, 10, 30))  # the third Monday
    await school.lesson(
        world.anna, world.alpha["id"], when(FUTURE, 21, 9, 30)
    )  # the fourth, overlapping its end

    response = await school.lessons(
        world.anna,
        world.alpha["id"],
        when(FUTURE, 0, 10),
        expect=409,
        repeat={
            "weekdays": [0],
            "until": "2040-03-26",
            "timezone": "UTC",
        },
    )

    found = conflicts_of(response)
    assert [c["starts_at"] for c in found if c["who"] == "teacher"] == [
        "2040-03-19T10:30:00Z",
        "2040-03-26T09:30:00Z",
    ]
    assert [c["starts_at"] for c in found] == sorted(c["starts_at"] for c in found)
    assert len(await school.future_calendar(world.anna)) == 2


async def test_at_most_twenty_conflicts_are_listed_sorted_by_time(world: World, school: School) -> None:
    daily = [0, 1, 2, 3, 4, 5, 6]
    until = (FUTURE + timedelta(days=24)).date().isoformat()
    await school.lessons(
        world.anna,
        world.alpha["id"],
        when(FUTURE, 0, 10),
        repeat={"weekdays": daily, "until": until, "timezone": "UTC"},
    )
    empty = await school.group(world.admin, "Empty", world.anna)

    response = await school.lessons(
        world.anna,
        empty["id"],
        when(FUTURE, 0, 10, 30),
        expect=409,
        repeat={
            "weekdays": daily,
            "until": until,
            "timezone": "UTC",
        },
    )

    found = conflicts_of(response)
    assert len(found) == 20
    assert [c["starts_at"] for c in found] == sorted(c["starts_at"] for c in found)
    assert found[0]["starts_at"] == "2040-03-05T10:00:00Z"


# --- Groups that change under the lessons ---


async def test_adding_a_busy_student_to_a_group_is_refused_and_changes_nothing(
    world: World, school: School
) -> None:
    await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 10))
    await school.lesson(world.olga, world.beta["id"], when(FUTURE, 0, 10, 30))
    url = f"/api/groups/{world.beta['id']}"

    response = await school.patch(world.admin, url, {"member_ids": [world.dan.id, world.bob.id]})
    groups = await school.client.get("/api/groups", headers=school.headers(world.olga))

    assert response.status_code == 409
    [busy] = conflicts_of(response.json())
    assert (busy["who"], busy["person"]["username"]) == ("student", "bob")
    assert busy["starts_at"] == "2040-03-05T10:00:00Z"
    assert [m["username"] for m in groups.json()[0]["members"]] == ["dan"]
    assert "Alpha" not in response.text


async def test_adding_a_free_student_or_removing_one_is_fine(world: World, school: School) -> None:
    await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 10))
    await school.lesson(world.olga, world.beta["id"], when(FUTURE, 0, 10, 30))
    eve = await school.person("eve")

    added = await school.patch(
        world.admin, f"/api/groups/{world.beta['id']}", {"member_ids": [world.dan.id, eve.id]}
    )
    removed = await school.patch(
        world.admin, f"/api/groups/{world.alpha['id']}", {"member_ids": [world.bob.id]}
    )

    assert added.status_code == removed.status_code == 200


async def test_a_student_whose_other_lesson_clashes_only_with_a_lesson_that_ended_may_join(
    world: World,
    school: School,
) -> None:
    await school.lesson(world.anna, world.alpha["id"], when(PAST, 0, 10))  # planned, long over
    await school.lesson(world.olga, world.beta["id"], when(PAST, 0, 10, 30))  # planned, long over

    response = await school.patch(
        world.admin, f"/api/groups/{world.beta['id']}", {"member_ids": [world.dan.id, world.bob.id]}
    )

    assert response.status_code == 200


async def test_the_new_student_is_checked_against_the_groups_planned_lessons_only(
    world: World, school: School
) -> None:
    done = await school.lesson(world.olga, world.beta["id"], when(PAST, 0, 10, 30))
    await school.conduct(world.olga, done)
    await school.lesson(world.anna, world.alpha["id"], when(PAST, 0, 10))  # bob's, planned and over
    other = await school.lesson(world.olga, world.beta["id"], when(FUTURE, 0, 10, 30))
    await school.cancel(world.olga, other)  # cancelled: nothing to check

    response = await school.patch(
        world.admin, f"/api/groups/{world.beta['id']}", {"member_ids": [world.dan.id, world.bob.id]}
    )

    assert response.status_code == 200


async def test_a_new_teacher_who_is_busy_blocks_the_change_and_a_free_one_takes_over_the_lessons_that_are_left(
    world: World,
    school: School,
) -> None:
    lena = await school.person("lena", "teacher")
    substituted = await school.lesson(world.admin, world.alpha["id"], when(FUTURE, 3, 10), teacher_id=lena.id)
    ahead = await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 10))
    over = await school.lesson(world.anna, world.alpha["id"], when(PAST, 0, 10))
    cancelled = await school.cancel(
        world.anna, await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 1, 10))
    )
    done = await school.conduct(
        world.anna, await school.lesson(world.anna, world.alpha["id"], when(PAST, 7, 10))
    )
    await school.lesson(world.olga, world.beta["id"], when(FUTURE, 0, 10, 30))
    url = f"/api/groups/{world.alpha['id']}"

    refused = await school.patch(world.admin, url, {"teacher_id": world.olga.id})
    taken = await school.patch(world.admin, url, {"teacher_id": lena.id})

    assert refused.status_code == 409
    assert [(c["who"], c["person"]["username"], c["starts_at"]) for c in conflicts_of(refused.json())] == [
        ("teacher", "olga", "2040-03-05T10:30:00Z"),
    ]
    assert taken.status_code == 200
    teachers = {
        x["id"]: x["teacher"]["username"]
        for x in await school.calendar(world.admin) + await school.future_calendar(world.admin)
    }
    assert teachers[ahead["id"]] == "lena"
    assert teachers[substituted["id"]] == "lena"
    assert teachers[over["id"]] == "anna"
    assert teachers[cancelled[0]["id"]] == "anna"
    assert teachers[done["id"]] == "anna"


async def test_the_new_teacher_is_checked_against_the_lessons_he_takes_over(
    world: World, school: School
) -> None:
    lena = await school.person("lena", "teacher")
    ahead = await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 10))
    await school.lesson(world.admin, world.beta["id"], when(FUTURE, 0, 10), teacher_id=lena.id)

    response = await school.patch(world.admin, f"/api/groups/{world.alpha['id']}", {"teacher_id": lena.id})

    assert response.status_code == 409
    assert [c["person"]["username"] for c in conflicts_of(response.json())] == ["lena"]
    assert (await school.future_calendar(world.anna))[0]["id"] == ahead["id"]


async def test_a_change_of_the_name_alone_does_not_look_at_the_lessons(world: World, school: School) -> None:
    await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 10))

    response = await school.patch(world.admin, f"/api/groups/{world.alpha['id']}", {"name": "Alpha 2"})

    assert response.status_code == 200
