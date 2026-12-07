"""McClient against a small WebSocket server that speaks the plugin protocol."""

import json
from collections.abc import AsyncIterator
from typing import Any

import pytest
from websockets.asyncio.server import Server, ServerConnection, serve

from app.infrastructure.mc_client import McClient
from src.exceptions import PluginActionError, PluginAuthError, PluginConnectionError

TOKEN = "plugin-token"


class FakePluginServer:
    """Answers like the plugin: checks ``auth``, then echoes each request back as its data."""

    def __init__(self) -> None:
        self.requests: list[dict[str, Any]] = []

    async def handle(self, ws: ServerConnection) -> None:
        async for raw in ws:
            request = json.loads(raw)
            self.requests.append(request)
            if request["action"] == "auth":
                if request["args"].get("token") != TOKEN:
                    await ws.send(json.dumps({"id": request["id"], "ok": False, "data": None,
                                              "error": {"code": "unauthorized", "message": "Wrong token"}}))
                    await ws.close()
                    return
                await ws.send(json.dumps({"id": request["id"], "ok": True, "data": {}, "error": None}))
            elif request["action"] == "world.fail":
                await ws.send(json.dumps({"id": request["id"], "ok": False, "data": None,
                                          "error": {"code": "unknown_block", "message": "Unknown block 'x'"}}))
            else:
                await ws.send(json.dumps({"id": request["id"], "ok": True, "data": {"echo": request},
                                          "error": None}))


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


async def test_an_unreachable_plugin_is_a_connection_error() -> None:
    client = McClient("ws://127.0.0.1:1", TOKEN, timeout=1)

    with pytest.raises(PluginConnectionError):
        await client.request("world.place", {})
