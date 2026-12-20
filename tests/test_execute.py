"""POST /api/execute: access token, the caller's player, queue limit and error mapping."""

import time
from datetime import UTC, datetime, timedelta

import pytest
from fakeredis.aioredis import FakeRedis
from httpx import AsyncClient

from app.core.config import limits
from app.core.exceptions import PluginActionError, PluginConnectionError
from app.modules.auth.tokens import TokenService, User
from app.modules.plots.service import Plot
from tests.conftest import QUEUE_SIZE, STEVE_PUBLIC_ID, FakePlots, FakePlugin

PLACE = {"type": "world", "name": "place", "args": {"x": 1, "y": 64, "z": -2, "block": "stone"}}
POSITION = {"type": "player", "name": "position", "args": {}}


# --- Access token ---


async def test_refuses_a_request_without_token(client: AsyncClient, plugin: FakePlugin) -> None:
    response = await client.post("/api/execute", json=PLACE)

    assert response.status_code == 401
    assert response.headers["WWW-Authenticate"] == "Bearer"
    assert response.json() == {"ok": False, "data": None, "error": "Missing access token"}
    assert plugin.calls == []


async def test_checks_the_token_before_the_body(client: AsyncClient) -> None:
    response = await client.post("/api/execute", json={"type": "nonsense"})

    assert response.status_code == 401


@pytest.mark.parametrize("header", ["Bearer not-a-jwt", "Basic dXNlcjpwYXNz", "Bearer "])
async def test_refuses_a_bad_authorization_header(client: AsyncClient, header: str) -> None:
    response = await client.post("/api/execute", json=PLACE, headers={"Authorization": header})

    assert response.status_code == 401


async def test_refuses_a_token_signed_with_another_key(client: AsyncClient, user: User) -> None:
    forged = TokenService("another-secret-that-is-long-enough-too").issue(user, timedelta(hours=1))

    response = await client.post("/api/execute", json=PLACE, headers={"Authorization": f"Bearer {forged}"})

    assert response.status_code == 401
    assert response.json()["error"] == "Invalid access token"


async def test_refuses_an_expired_token(client: AsyncClient, tokens: TokenService, user: User) -> None:
    old = tokens.issue(user, timedelta(hours=1), now=datetime.now(UTC) - timedelta(days=1))

    response = await client.post("/api/execute", json=PLACE, headers={"Authorization": f"Bearer {old}"})

    assert response.status_code == 401
    assert response.json()["error"] == "Access token has expired"


# --- Commands ---


async def test_runs_a_world_command_for_the_caller(
    client: AsyncClient,
    auth: dict[str, str],
    plugin: FakePlugin,
) -> None:
    plugin.data = {"changed": True}

    response = await client.post("/api/execute", json=PLACE, headers=auth)

    assert response.status_code == 200
    assert response.json() == {"ok": True, "data": {"changed": True}, "error": None}
    # Unset optional arguments are left out
    assert plugin.calls == [("world.place", {"x": 1, "y": 64, "z": -2, "block": "stone"}, STEVE_PUBLIC_ID)]
    # The plugin marks the blocks the caller's code places as the caller's
    assert plugin.players == ["Steve"]


async def test_sends_the_callers_plot(
    client: AsyncClient,
    auth: dict[str, str],
    plugin: FakePlugin,
    plots: FakePlots,
) -> None:
    response = await client.post("/api/execute", json=PLACE, headers=auth)

    assert response.status_code == 200
    assert plugin.plots == [{"world": "plots", "gx": 1, "gz": 0}]
    assert plots.asked == [7]


async def test_answers_409_without_a_plot(
    client: AsyncClient,
    auth: dict[str, str],
    plugin: FakePlugin,
    plots: FakePlots,
    redis: FakeRedis,
) -> None:
    plots.plot = None

    response = await client.post("/api/execute", json=PLACE, headers=auth)

    assert response.status_code == 409
    assert response.json()["data"]["code"] == "no_plot"
    assert plugin.calls == []
    assert await redis.zcard("mcide:queue:7") == 0
    plots.plot = Plot("plots", 1, 0)
    assert (await client.post("/api/execute", json=PLACE, headers=auth)).status_code == 200


async def test_no_plot_wins_over_a_full_queue(
    client: AsyncClient,
    auth: dict[str, str],
    plugin: FakePlugin,
    plots: FakePlots,
    redis: FakeRedis,
) -> None:
    now = time.time()
    await redis.zadd("mcide:queue:7", {f"busy-{i}": now for i in range(QUEUE_SIZE)})
    plots.plot = None

    response = await client.post("/api/execute", json=PLACE, headers=auth)

    assert response.status_code == 409
    assert response.json()["data"]["code"] == "no_plot"
    assert plugin.calls == []


async def test_place_many_sends_the_list_as_it_is(
    client: AsyncClient,
    auth: dict[str, str],
    plugin: FakePlugin,
) -> None:
    plugin.data = {"changed": 2, "count": 2}
    command = {
        "type": "world",
        "name": "place_many",
        "args": {"blocks": [[0, 64, 0, "stone"], [1, 64, 0, "glass"]], "mode": "keep"},
    }

    response = await client.post("/api/execute", json=command, headers=auth)

    assert response.status_code == 200
    # Tuples here; the JSON to the plugin has them as arrays again
    assert plugin.calls == [
        (
            "world.place_many",
            {
                "blocks": [(0, 64, 0, "stone"), (1, 64, 0, "glass")],
                "mode": "keep",
            },
            STEVE_PUBLIC_ID,
        )
    ]


async def test_player_commands_act_on_the_callers_own_player(
    client: AsyncClient,
    auth: dict[str, str],
    plugin: FakePlugin,
) -> None:
    await client.post("/api/execute", json=POSITION, headers=auth)
    await client.post(
        "/api/execute",
        json={"type": "player", "name": "teleport", "args": {"x": 1, "y": 2, "z": 3}},
        headers=auth,
    )

    assert plugin.calls == [
        ("player.position", {"player": "Steve"}, STEVE_PUBLIC_ID),
        ("player.teleport", {"x": 1, "y": 2, "z": 3, "player": "Steve"}, STEVE_PUBLIC_ID),
    ]


async def test_set_time_without_time_sends_no_time(
    client: AsyncClient,
    auth: dict[str, str],
    plugin: FakePlugin,
) -> None:
    for args in ({"time": 18000}, {}):
        await client.post(
            "/api/execute", json={"type": "player", "name": "set_time", "args": args}, headers=auth
        )

    assert plugin.calls == [
        ("player.set_time", {"time": 18000, "player": "Steve"}, STEVE_PUBLIC_ID),
        ("player.set_time", {"player": "Steve"}, STEVE_PUBLIC_ID),
    ]


async def test_a_client_cannot_choose_the_player(
    client: AsyncClient,
    auth: dict[str, str],
    plugin: FakePlugin,
) -> None:
    response = await client.post(
        "/api/execute",
        json={"type": "player", "name": "message", "args": {"player": "Alex", "text": "hi"}},
        headers=auth,
    )

    assert response.status_code == 422
    assert {
        "loc": ["body", "player", "message", "args", "player"],
        "msg": "Extra inputs are not permitted",
    } in response.json()["data"]["errors"]
    assert plugin.calls == []


@pytest.mark.parametrize(
    "command",
    [
        {"type": "world", "name": "explode", "args": {}},
        {"type": "world", "name": "place", "args": {"x": 1, "y": 2, "z": 3}},
        {"type": "player", "name": "message", "args": {"text": "§c"}},
        {
            "type": "world",
            "name": "entity_set_name",
            "args": {"uuid": "0b4e7d1c-3f2a-4c5e-9a8b-1d2e3f4a5b6c", "name": "§c"},
        },
        {"type": "world", "name": "place", "args": {**PLACE["args"], "mode": "smash"}},
        {"type": "world", "name": "place_many", "args": {"blocks": [[0, 64, 0]]}},
        {"type": "world", "name": "place_many", "args": {"blocks": [[0, 64, 0, "stone", "extra"]]}},
        {"type": "world", "name": "place_many", "args": {"blocks": [[0.5, 64, 0, "stone"]]}},
        {"type": "world", "name": "place_many", "args": {"blocks": [[0, 64, 0, "stone"]], "mode": "hollow"}},
        {
            "type": "world",
            "name": "place_many",
            "args": {"blocks": [[0, 64, 0, "stone"]] * (limits.max_place_many_blocks + 1)},
        },
        {"type": "player", "name": "set_time", "args": {"time": 24000}},
        {"type": "player", "name": "set_time", "args": {"time": -1}},
        {"type": "player", "name": "set_weather", "args": {"weather": "thunder"}},
        {"type": "player", "name": "give", "args": {"item": "diamond", "count": 0}},
        {"type": "player", "name": "give", "args": {"item": "diamond", "count": 65}},
        {"type": "player", "name": "give", "args": {"item": ""}},
        {"type": "player", "name": "clear_inventory", "args": {"item": ""}},
        {"type": "player", "name": "add_xp", "args": {"levels": 101}},
        {"type": "player", "name": "add_xp", "args": {"levels": -101}},
        {"type": "player", "name": "add_xp", "args": {}},
        {"type": "player", "name": "effect", "args": {"effect": "speed", "seconds": 0}},
        {"type": "player", "name": "effect", "args": {"effect": "speed", "seconds": 301}},
        {"type": "player", "name": "effect", "args": {"effect": "speed", "seconds": 10, "level": 6}},
        {"type": "player", "name": "effect", "args": {"effect": "speed"}},
        {"type": "player", "name": "clear_effects", "args": {"effect": ""}},
        {
            "type": "world",
            "name": "drop_item",
            "args": {"x": 0, "y": 64, "z": 0, "item": "apple", "count": 65},
        },
        {
            "type": "world",
            "name": "spawn_particle",
            "args": {"x": 0, "y": 64, "z": 0, "particle": "heart", "count": 101},
        },
        {
            "type": "world",
            "name": "spawn_particle",
            "args": {"x": 0, "y": 64, "z": 0, "particle": "heart", "spread": 6},
        },
        {"type": "world", "name": "entity_nearby", "args": {"x": 0, "y": 64, "z": 0, "radius": 33}},
        {"type": "world", "name": "entity_nearby", "args": {"x": 0, "y": 64, "z": 0, "radius": 0}},
        {
            "type": "world",
            "name": "play_sound",
            "args": {"x": 0, "y": 64, "z": 0, "sound": "ui.button.click", "volume": 2},
        },
        {
            "type": "world",
            "name": "play_sound",
            "args": {"x": 0, "y": 64, "z": 0, "sound": "ui.button.click", "pitch": 0.1},
        },
    ],
)
async def test_refuses_invalid_commands(
    client: AsyncClient,
    auth: dict[str, str],
    plugin: FakePlugin,
    command: dict,
) -> None:
    response = await client.post("/api/execute", json=command, headers=auth)

    assert response.status_code == 422
    assert response.json()["ok"] is False
    assert plugin.calls == []


# --- Errors of the plugin ---


@pytest.mark.parametrize(
    ("code", "status"),
    [
        ("unknown_block", 400),
        ("forbidden_item", 400),
        ("out_of_workspace", 400),
        ("player_not_found", 404),
        ("bad_request", 502),
        ("internal_error", 502),
    ],
)
async def test_maps_plugin_errors_to_http_statuses(
    client: AsyncClient,
    auth: dict[str, str],
    plugin: FakePlugin,
    code: str,
    status: int,
) -> None:
    plugin.error = PluginActionError(code=code, detail="details")

    response = await client.post("/api/execute", json=PLACE, headers=auth)

    assert response.status_code == status
    assert response.json()["data"] == {"code": code}


async def test_answers_429_when_the_plugin_queue_is_full(
    client: AsyncClient,
    auth: dict[str, str],
    plugin: FakePlugin,
) -> None:
    plugin.error = PluginActionError(code="queue_full", detail="Too many commands at once")

    response = await client.post("/api/execute", json=PLACE, headers=auth)

    assert response.status_code == 429
    assert response.headers["Retry-After"] == "1"


async def test_answers_503_when_the_plugin_is_down(
    client: AsyncClient,
    auth: dict[str, str],
    plugin: FakePlugin,
) -> None:
    plugin.error = PluginConnectionError("refused")

    response = await client.post("/api/execute", json=PLACE, headers=auth)

    assert response.status_code == 503
    assert response.json()["error"] == "Minecraft server is unavailable"


# --- Queue limit ---


async def test_answers_429_when_the_users_queue_is_full(
    client: AsyncClient,
    auth: dict[str, str],
    plugin: FakePlugin,
    redis: FakeRedis,
) -> None:
    now = time.time()
    await redis.zadd("mcide:queue:7", {f"busy-{i}": now for i in range(QUEUE_SIZE)})

    response = await client.post("/api/execute", json=PLACE, headers=auth)

    assert response.status_code == 429
    assert response.headers["Retry-After"] == "1"
    assert response.json()["data"] == {"code": "queue_full"}
    assert plugin.calls == []


async def test_the_queue_limit_is_per_user(
    client: AsyncClient,
    tokens: TokenService,
    plugin: FakePlugin,
    redis: FakeRedis,
) -> None:
    await redis.zadd("mcide:queue:7", {f"busy-{i}": time.time() for i in range(QUEUE_SIZE)})
    other = tokens.issue(
        User(id="8", nick="Alex", public_id="9a3c5e7f-1b2d-4f60-8e4a-6c8b0d2f4e61"), timedelta(hours=1)
    )

    response = await client.post("/api/execute", json=PLACE, headers={"Authorization": f"Bearer {other}"})

    assert response.status_code == 200


async def test_frees_the_queue_place_after_the_command(
    client: AsyncClient,
    auth: dict[str, str],
    plugin: FakePlugin,
    redis: FakeRedis,
) -> None:
    await client.post("/api/execute", json=PLACE, headers=auth)
    plugin.error = PluginActionError(code="unknown_block", detail="no")
    await client.post("/api/execute", json=PLACE, headers=auth)

    assert await redis.zcard("mcide:queue:7") == 0
