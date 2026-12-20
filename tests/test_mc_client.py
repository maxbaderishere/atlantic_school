"""McClient against a small WebSocket server that speaks the plugin protocol."""

import asyncio
import contextlib
import json
from collections.abc import AsyncIterator
from typing import Any

import pytest
from websockets.asyncio.server import Server, ServerConnection, serve

from app.core.exceptions import PluginActionError, PluginAuthError, PluginConnectionError
from app.infrastructure.mc_client import McClient

TOKEN = "plugin-token"


class FakePluginServer:
    """Answers like the plugin: checks ``auth``, then echoes each request back as its data."""

    def __init__(self) -> None:
        self.requests: list[dict[str, Any]] = []
        self.events: list[dict[str, Any]] = []
        """Messages sent right after a successful ``auth``."""

    async def handle(self, ws: ServerConnection) -> None:
        async for raw in ws:
            request = json.loads(raw)
            self.requests.append(request)
            if request["action"] == "auth":
                if request["args"].get("token") != TOKEN:
                    await ws.send(
                        json.dumps(
                            {
                                "id": request["id"],
                                "ok": False,
                                "data": None,
                                "error": {"code": "unauthorized", "message": "Wrong token"},
                            }
                        )
                    )
                    await ws.close()
                    return
                await ws.send(json.dumps({"id": request["id"], "ok": True, "data": {}, "error": None}))
                for event in self.events:
                    await ws.send(json.dumps(event))
            elif request["action"] == "world.slow":
                await asyncio.sleep(0.3)
                await ws.send(json.dumps({"id": request["id"], "ok": True, "data": {}, "error": None}))
            elif request["action"] == "world.fail":
                await ws.send(
                    json.dumps(
                        {
                            "id": request["id"],
                            "ok": False,
                            "data": None,
                            "error": {"code": "unknown_block", "message": "Unknown block 'x'"},
                        }
                    )
                )
            else:
                await ws.send(
                    json.dumps({"id": request["id"], "ok": True, "data": {"echo": request}, "error": None})
                )


@pytest.fixture
def fake() -> FakePluginServer:
    return FakePluginServer()


@pytest.fixture
async def url(fake: FakePluginServer) -> AsyncIterator[str]:
    server: Server
    async with serve(fake.handle, "127.0.0.1", 0) as server:
        port = next(iter(server.sockets)).getsockname()[1]
        yield f"ws://127.0.0.1:{port}"


async def test_authenticates_then_sends_the_owner(url: str, fake: FakePluginServer) -> None:
    client = McClient(url, TOKEN, timeout=2)
    try:
        data = await client.request("world.place", {"x": 1}, owner="7", player="Steve")
    finally:
        await client.close()

    assert fake.requests[0]["action"] == "auth"
    assert data["echo"]["action"] == "world.place"
    assert data["echo"]["args"] == {"x": 1}
    assert data["echo"]["owner"] == "7"
    assert data["echo"]["player"] == "Steve"


async def test_sends_the_plot(url: str) -> None:
    client = McClient(url, TOKEN, timeout=2)
    plot = {"world": "plots", "gx": 1, "gz": 0}
    try:
        data = await client.request("world.place", {"x": 1}, owner="7", plot=plot)
    finally:
        await client.close()

    assert data["echo"]["plot"] == plot


async def test_leaves_the_owner_out_when_there_is_none(url: str) -> None:
    client = McClient(url, TOKEN, timeout=2)
    try:
        data = await client.request("world.place", {"x": 1})
    finally:
        await client.close()

    assert "owner" not in data["echo"]
    assert "player" not in data["echo"]
    assert "plot" not in data["echo"]


async def test_a_request_may_wait_longer_than_the_client(url: str) -> None:
    client = McClient(url, TOKEN, timeout=0.1)
    try:
        assert await client.request("world.slow", {}, owner="7", timeout=2) == {}
        with pytest.raises(PluginConnectionError):
            await client.request("world.slow", {}, owner="7")
    finally:
        await client.close()


async def test_raises_the_plugins_error_code(url: str) -> None:
    client = McClient(url, TOKEN, timeout=2)
    try:
        with pytest.raises(PluginActionError) as error:
            await client.request("world.fail", {}, owner="7")
    finally:
        await client.close()

    assert error.value.code == "unknown_block"


async def test_a_wrong_token_is_an_auth_error(url: str) -> None:
    client = McClient(url, "wrong", timeout=2)
    try:
        with pytest.raises(PluginAuthError):
            await client.request("world.place", {})
    finally:
        await client.close()


async def test_hands_events_to_the_handler(url: str, fake: FakePluginServer) -> None:
    fake.events.append({"event": "player.join", "data": {"uuid": "u", "nick": "Steve"}})
    received: list[tuple[str, dict[str, Any]]] = []
    arrived = asyncio.Event()

    async def handler(name: str, data: dict[str, Any]) -> None:
        received.append((name, data))
        arrived.set()

    client = McClient(url, TOKEN, timeout=2)
    client.set_event_handler(handler)
    try:
        await client.request("world.place", {})
        await asyncio.wait_for(arrived.wait(), 2)
    finally:
        await client.close()

    assert received == [("player.join", {"uuid": "u", "nick": "Steve"})]


async def test_runs_the_connect_handler_after_auth(url: str, fake: FakePluginServer) -> None:
    calls: list[int] = []
    arrived = asyncio.Event()

    async def handler() -> None:
        calls.append(1)
        arrived.set()

    client = McClient(url, TOKEN, timeout=2)
    client.set_connect_handler(handler)
    try:
        await client.request("world.place", {})
        await asyncio.wait_for(arrived.wait(), 2)
        await client.request("world.place", {})
    finally:
        await client.close()

    assert calls == [1]


async def test_close_cancels_running_handlers(url: str, fake: FakePluginServer) -> None:
    fake.events.append({"event": "player.join", "data": {"uuid": "u", "nick": "Steve"}})
    started = asyncio.Event()
    cancelled: list[bool] = []

    async def handler(name: str, data: dict[str, Any]) -> None:
        started.set()
        try:
            await asyncio.Event().wait()
        except asyncio.CancelledError:
            cancelled.append(True)
            raise

    client = McClient(url, TOKEN, timeout=2)
    client.set_event_handler(handler)
    await client.request("world.place", {})
    await asyncio.wait_for(started.wait(), 2)
    await client.close()

    assert cancelled == [True]


async def test_a_failing_handler_keeps_the_connection(url: str, fake: FakePluginServer) -> None:
    fake.events.append({"event": "player.join", "data": {}})
    called = asyncio.Event()

    async def handler(name: str, data: dict[str, Any]) -> None:
        called.set()
        raise RuntimeError("boom")

    client = McClient(url, TOKEN, timeout=2)
    client.set_event_handler(handler)
    try:
        await client.request("world.place", {})
        await asyncio.wait_for(called.wait(), 2)
        data = await client.request("world.place", {"x": 1})
    finally:
        await client.close()

    assert data["echo"]["args"] == {"x": 1}


async def test_keep_connected_connects_without_requests(url: str, fake: FakePluginServer) -> None:
    client = McClient(url, TOKEN, timeout=2)
    task = asyncio.create_task(client.keep_connected(0.05))
    try:
        async with asyncio.timeout(2):
            while not fake.requests:
                await asyncio.sleep(0.01)
    finally:
        task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await task
        await client.close()

    assert fake.requests[0]["action"] == "auth"


async def test_an_unreachable_plugin_is_a_connection_error() -> None:
    client = McClient("ws://127.0.0.1:1", TOKEN, timeout=1)

    with pytest.raises(PluginConnectionError):
        await client.request("world.place", {})
