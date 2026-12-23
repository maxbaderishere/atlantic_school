"""The progress of lessons on the server: what a student did on one computer is there on another."""

from typing import Any

import pytest

from app.modules.users.models import UserModel
from tests.panel import School, World, school, world  # noqa: F401  (the fixtures)

URL = "/api/my/progress"
RECORD_FIELDS = {"lesson_id", "done", "hints", "project_id", "updated_at"}

not_yet = pytest.mark.xfail(strict=True, reason="E2")


def record(
    lesson_id: str = "first-blocks",
    done: list[str] | None = None,
    hints: dict[str, int] | None = None,
    project_id: int | None = None,
) -> dict[str, Any]:
    """One lesson as the page sends it."""
    return {"lesson_id": lesson_id, "done": done or [], "hints": hints or {}, "project_id": project_id}


async def send(school: School, who: UserModel, records: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Send progress as ``who`` and return everything the server has of theirs."""
    response = await school.post(who, URL, records)
    assert response.status_code == 200, response.text
    return response.json()


async def read(school: School, who: UserModel) -> list[dict[str, Any]]:
    """Return the progress the server gives ``who``."""
    response = await school.client.get(URL, headers=school.headers(who))
    assert response.status_code == 200, response.text
    return response.json()


def without_time(records: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The records without ``updated_at``, to compare with what was sent."""
    return [{key: value for key, value in item.items() if key != "updated_at"} for item in records]


@not_yet
async def test_what_a_student_did_on_one_computer_is_there_on_another(school: School, world: World) -> None:
    assert await read(school, world.bob) == []

    sent = record(done=["hello", "place"], hints={"place": 1}, project_id=7)
    answer = await send(school, world.bob, [sent])

    got = await read(school, world.bob)
    assert got == answer
    assert without_time(got) == [sent]
    assert set(got[0]) == RECORD_FIELDS
    assert got[0]["updated_at"]


@not_yet
async def test_all_lessons_come_back_sorted_by_id(school: School, world: World) -> None:
    await send(school, world.bob, [record("orchestra", ["tone"])])

    answer = await send(school, world.bob, [record("beacon", ["once"])])

    assert [item["lesson_id"] for item in answer] == ["beacon", "orchestra"]


@not_yet
async def test_steps_of_two_computers_are_added_up_and_the_bigger_hint_stays(
    school: School, world: World
) -> None:
    await send(school, world.bob, [record(done=["hello", "place"], hints={"place": 2, "order": 1})])

    await send(
        school,
        world.bob,
        [record(done=["order", "hello", "extra"], hints={"place": 1, "order": 3, "extra": 1})],
    )

    [got] = await read(school, world.bob)
    assert got["done"] == ["hello", "place", "order", "extra"]
    assert got["hints"] == {"place": 2, "order": 3, "extra": 1}


@not_yet
async def test_an_old_computer_takes_nothing_away(school: School, world: World) -> None:
    full = record(done=["hello", "place"], hints={"place": 2}, project_id=7)
    await send(school, world.bob, [full])

    await send(school, world.bob, [record(done=["hello"])])

    assert without_time(await read(school, world.bob)) == [full]


@not_yet
async def test_the_same_progress_sent_again_changes_nothing(school: School, world: World) -> None:
    sent = [record(done=["hello"], hints={"hello": 1}, project_id=7)]
    first = await send(school, world.bob, sent)

    assert await send(school, world.bob, sent) == first
    assert await read(school, world.bob) == first


@not_yet
async def test_no_project_keeps_the_known_one_and_another_number_replaces_it(
    school: School, world: World
) -> None:
    await send(school, world.bob, [record(project_id=7)])

    await send(school, world.bob, [record(done=["hello"], project_id=None)])
    assert (await read(school, world.bob))[0]["project_id"] == 7

    await send(school, world.bob, [record(project_id=9)])
    assert (await read(school, world.bob))[0]["project_id"] == 9


@not_yet
async def test_nobody_sees_or_changes_the_progress_of_another(school: School, world: World) -> None:
    mine = record(done=["hello"], project_id=7)
    await send(school, world.bob, [mine])

    for other in (world.cat, world.anna, world.admin):
        assert await read(school, other) == []

    await send(school, world.cat, [record(done=["place"], project_id=9)])
    assert without_time(await read(school, world.bob)) == [mine]


@not_yet
@pytest.mark.parametrize("method", ["GET", "POST"])
async def test_a_guest_is_refused(school: School, method: str) -> None:
    response = await school.client.request(method, URL, json=[record()] if method == "POST" else None)

    assert response.status_code == 401


@not_yet
@pytest.mark.parametrize(
    "body",
    [
        [],
        [record("First-Blocks")],
        [record("first_blocks")],
        [record("-blocks")],
        [record("a" * 65)],
        [record(done=["Not a step"])],
        [record(hints={"Not a step": 1})],
        [record(), record()],
        [record(f"lesson-{number}") for number in range(101)],
        [record(done=[f"step-{number}" for number in range(101)])],
        [record(hints={f"step-{number}": 1 for number in range(101)})],
        [record(hints={"hello": -1})],
        [record(hints={"hello": 51})],
        [record(project_id=0)],
    ],
    ids=[
        "no lessons",
        "capitals",
        "underscore",
        "leading dash",
        "too long",
        "bad step",
        "bad hinted step",
        "a lesson twice",
        "101 lessons",
        "101 steps",
        "101 hints",
        "negative hint",
        "too many hints",
        "no such project number",
    ],
)
async def test_a_wrong_body_is_refused(school: School, world: World, body: list[dict[str, Any]]) -> None:
    response = await school.post(world.bob, URL, body)

    assert response.status_code == 422, response.text
    assert await read(school, world.bob) == []


@not_yet
async def test_no_more_than_300_lessons_and_nothing_of_the_refused_request_is_written(
    school: School, world: World
) -> None:
    for hundred in range(3):
        await send(school, world.bob, [record(f"lesson-{hundred}-{number}") for number in range(100)])
    before = await read(school, world.bob)
    assert len(before) == 300

    response = await school.post(world.bob, URL, [record("lesson-0-0", ["hello"]), record("one-more")])

    assert response.status_code == 409, response.text
    assert response.json()["data"]["code"] == "too_much_progress"
    assert await read(school, world.bob) == before
    # a lesson that is already there may still grow
    await send(school, world.bob, [record("lesson-0-0", ["hello"])])


@not_yet
@pytest.mark.parametrize("field", ["done", "hints"])
async def test_no_more_than_100_steps_in_a_lesson_after_the_merge(
    school: School, world: World, field: str
) -> None:
    def steps(first: int, count: int) -> dict[str, Any]:
        names = [f"step-{number}" for number in range(first, first + count)]
        return record(done=names) if field == "done" else record(hints=dict.fromkeys(names, 1))

    before = await send(school, world.bob, [steps(0, 100)])

    response = await school.post(world.bob, URL, [record("beacon", ["once"]), steps(100, 1)])

    assert response.status_code == 409, response.text
    assert response.json()["data"]["code"] == "too_much_progress"
    assert await read(school, world.bob) == before
