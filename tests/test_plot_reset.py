"""POST /api/plot/reset: the student's own plot, the cooldown in Redis and the plugin's answer."""

import pytest
from fakeredis.aioredis import FakeRedis
from httpx import AsyncClient

from app.core.exceptions import PluginActionError, PluginConnectionError
from tests.conftest import PLOT_RESET_COOLDOWN, PLOT_RESET_TIMEOUT, STEVE_PUBLIC_ID, FakePlots, FakePlugin

URL = "/api/plot/reset"


async def test_resets_the_callers_plot_for_them(
    client: AsyncClient, auth: dict[str, str], plugin: FakePlugin, plots: FakePlots,
) -> None:
    response = await client.post(URL, headers=auth)

    assert response.status_code == 200
    assert response.json() == {"ok": True, "data": {}, "error": None}
    assert plots.asked == [7]
    assert plugin.calls == [("plot.reset", {"world": "plots", "gx": 1, "gz": 0}, STEVE_PUBLIC_ID)]
    assert plugin.players == ["Steve"]
    assert plugin.timeouts == [PLOT_RESET_TIMEOUT]


async def test_needs_a_token(client: AsyncClient, plugin: FakePlugin) -> None:
    response = await client.post(URL)

    assert response.status_code == 401
    assert plugin.calls == []


async def test_a_user_without_a_plot_gets_no_plot(
    client: AsyncClient, auth: dict[str, str], plugin: FakePlugin, plots: FakePlots,
) -> None:
    plots.plot = None

    response = await client.post(URL, headers=auth)

    assert response.status_code == 409
    assert response.json()["data"]["code"] == "no_plot"
    assert plugin.calls == []


async def test_a_second_reset_waits_for_the_cooldown(
    client: AsyncClient, auth: dict[str, str], plugin: FakePlugin,
) -> None:
    await client.post(URL, headers=auth)

    response = await client.post(URL, headers=auth)

    assert response.status_code == 429
    assert response.json()["data"]["code"] == "too_many_requests"
    assert 1 <= int(response.headers["Retry-After"]) <= PLOT_RESET_COOLDOWN
    assert len(plugin.calls) == 1


async def test_the_cooldown_is_per_user(
    client: AsyncClient, auth: dict[str, str], plugin: FakePlugin, redis: FakeRedis,
) -> None:
    await redis.set("mcide:plot-reset:8", "1", ex=PLOT_RESET_COOLDOWN)

    response = await client.post(URL, headers=auth)

    assert response.status_code == 200


async def test_a_failed_reset_may_be_tried_again_at_once(
    client: AsyncClient, auth: dict[str, str], plugin: FakePlugin,
) -> None:
    plugin.error = PluginActionError(code="internal_error", detail="The plot could not be reset")
    failed = await client.post(URL, headers=auth)
    plugin.error = None

    again = await client.post(URL, headers=auth)

    assert failed.status_code == 502
    assert again.status_code == 200
    assert len(plugin.calls) == 2


async def test_an_unreachable_plugin_is_unavailable(
    client: AsyncClient, auth: dict[str, str], plugin: FakePlugin,
) -> None:
    plugin.error = PluginConnectionError("Plugin did not answer 'plot.reset' in time")

    response = await client.post(URL, headers=auth)

    assert response.status_code == 503


@pytest.mark.xfail(strict=True, reason="plot reset only while the student is in the game")
async def test_a_student_who_is_not_in_the_game_is_told_so_and_may_retry_at_once(
    client: AsyncClient, auth: dict[str, str], plugin: FakePlugin,
) -> None:
    plugin.error = PluginActionError(code="player_not_found", detail="Player 'Steve' is not online")
    offline = await client.post(URL, headers=auth)
    plugin.error = None

    joined = await client.post(URL, headers=auth)

    assert offline.status_code == 404
    assert offline.json()["data"]["code"] == "player_not_found"
    assert joined.status_code == 200
    # The plugin looks the player up by this name
    assert [args["player"] for _, args, _ in plugin.calls] == ["Steve", "Steve"]
