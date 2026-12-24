"""Each running tab observes only the signed-in player's actions after Start."""

from fastapi import FastAPI
from httpx import AsyncClient

from app.modules.execution.events import PlayerEvents


async def test_event_poll(app: FastAPI, client: AsyncClient, auth: dict[str, str]) -> None:
    events = app.state.player_events = PlayerEvents()
    action = {"kind": "break", "x": 1, "y": -1, "z": 0, "block": "stone"}
    assert (await client.post("/api/events", json={})).status_code == 401
    assert (await client.post("/api/events", json={"nick": "Alex"}, headers=auth)).status_code == 422
    start = await client.post("/api/events", json={}, headers=auth)
    cursor = start.json()["data"]["cursor"]
    events.poll("Alex", None)
    events.publish(dict(action, nick="Alex", x=3))
    events.publish(dict(action, nick="steve"))
    for _ in range(2):
        response = await client.post("/api/events", json={"cursor": cursor}, headers=auth)
        batch = response.json()["data"]
        assert batch["events"] == [action]
        assert events.poll("Steve", batch["cursor"])["events"] == []
    assert events.poll("Steve", None)["events"] == []


def test_slow_reader_gets_bounded_history_in_order() -> None:
    events = PlayerEvents()
    events.poll("Steve", None)
    for x in range(150):
        events.publish({"nick": "Steve", "kind": "step", "x": x, "y": 0, "z": 0, "block": "stone"})
    batch = events.poll("Steve", 0)
    assert [event["x"] for event in batch["events"]] == list(range(22, 150))
    assert events.poll("Steve", batch["cursor"])["events"] == []
