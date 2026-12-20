"""The Minecraft entry points use the same lessons and staff accounts as the panel."""

from datetime import UTC, datetime, timedelta

import pytest
from fastapi import FastAPI

from tests.panel import School, World, school, world  # noqa: F401

START = "/internal/classroom/lessons/start"
HEADERS = {"X-Classroom-Token": "classroom-test-token"}


@pytest.fixture(autouse=True)
def classroom_token(app: FastAPI, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(app.state, "classroom_token", HEADERS["X-Classroom-Token"], raising=False)


async def test_game_can_finish_its_nearest_slot_before_the_scheduled_start(
    world: World, school: School
) -> None:
    now = datetime.now(UTC)
    await school.lesson(world.anna, world.alpha["id"], now - timedelta(minutes=12), minutes=14)
    eligible = await school.lesson(world.anna, world.alpha["id"], now + timedelta(minutes=5))
    await school.change(world.cat, is_active=False)

    response = await school.client.post(START, json={"nick": "annie"}, headers=HEADERS)
    assert response.status_code == 200
    assert response.json() == {
        "id": eligible["id"],
        "ends_at": eligible["ends_at"],
        "students": {world.bob.mc_nick: str(world.bob.public_id)},
    }

    finish = f"/internal/classroom/lessons/{eligible['id']}/end"
    foreign = await school.client.post(finish, json={"nick": world.admin.mc_nick}, headers=HEADERS)
    assert foreign.status_code == 404
    for _ in range(2):
        response = await school.client.post(finish, json={"nick": world.anna.mc_nick}, headers=HEADERS)
        assert response.status_code == 204

    lessons = await school.calendar(
        world.anna,
        **{"from": (now - timedelta(hours=1)).isoformat(), "to": (now + timedelta(hours=2)).isoformat()},
    )
    assert {lesson["id"]: lesson["status"] for lesson in lessons}[eligible["id"]] == "conducted"


async def test_game_slot_requires_the_plugin_token_active_staff_and_an_eligible_lesson(
    world: World,
    school: School,
) -> None:
    now = datetime.now(UTC)
    await school.lesson(world.anna, world.alpha["id"], now - timedelta(minutes=20), minutes=30)
    await school.lesson(world.anna, world.alpha["id"], now + timedelta(minutes=16), minutes=15)
    response = await school.client.post(
        START, json={"nick": world.anna.mc_nick}, headers=school.headers(world.anna)
    )
    assert response.status_code == 403
    response = await school.client.post(START, json={"nick": world.bob.mc_nick}, headers=HEADERS)
    assert response.status_code == 403
    response = await school.client.post(START, json={"nick": world.anna.mc_nick}, headers=HEADERS)
    assert response.status_code == 404
