"""The student's ``mc`` module outside the browser: ``js`` and ``pyodide`` are faked.

Checks the transport: the bearer token, renewing it with the refresh cookie on 401,
waiting on 429, and the error the student sees.
"""

import json
import sys
import types
from collections.abc import Iterator
from typing import Any

import pytest


class FakeXhr:
    """A synchronous XMLHttpRequest answered from the test's script."""

    script: list[tuple[str, int, dict[str, Any], dict[str, str]]] = []
    sent: list[dict[str, Any]] = []

    def __init__(self) -> None:
        self.headers: dict[str, str] = {}
        self.status = 0
        self.responseText = ""
        self._response_headers: dict[str, str] = {}

    @classmethod
    def new(cls) -> "FakeXhr":
        return cls()

    def open(self, method: str, url: str, is_async: bool) -> None:
        assert is_async is False, "the mc module must use synchronous requests"
        self.url = url

    def setRequestHeader(self, name: str, value: str) -> None:  # noqa: N802 (JS API)
        self.headers[name] = value

    def send(self, body: str | None = None) -> None:
        self.sent.append({"url": self.url, "headers": dict(self.headers), "body": body})
        url, status, payload, headers = self.script.pop(0)
        assert url == self.url, f"expected a request to {url}, got {self.url}"
        self.status = status
        self.responseText = json.dumps(payload)
        self._response_headers = headers

    def getResponseHeader(self, name: str) -> str | None:  # noqa: N802 (JS API)
        return self._response_headers.get(name)


@pytest.fixture
def mc(monkeypatch: pytest.MonkeyPatch) -> Iterator[types.ModuleType]:
    """The ``mc`` package imported against fake browser modules, with a fresh request script."""
    waits: list[float] = []
    js = types.ModuleType("js")
    js.XMLHttpRequest = FakeXhr  # type: ignore[attr-defined]
    js.Atomics = types.SimpleNamespace(wait=lambda state, index, value, ms: waits.append(ms))  # type: ignore[attr-defined]
    js.interruptState = object()  # type: ignore[attr-defined]
    js.mcToken = "old-token"  # type: ignore[attr-defined]
    pyodide_js = types.ModuleType("pyodide_js")
    pyodide_js.checkInterrupt = lambda: None  # type: ignore[attr-defined]
    pyodide = types.ModuleType("pyodide")
    ffi = types.ModuleType("pyodide.ffi")
    ffi.JsException = type("JsException", (Exception,), {})  # type: ignore[attr-defined]

    for name, module in {"js": js, "pyodide_js": pyodide_js, "pyodide": pyodide, "pyodide.ffi": ffi}.items():
        monkeypatch.setitem(sys.modules, name, module)
    for name in [n for n in sys.modules if n == "mc" or n.startswith("mc.")]:
        monkeypatch.delitem(sys.modules, name)

    FakeXhr.script = []
    FakeXhr.sent = []
    import mc as package

    package.waits = waits  # type: ignore[attr-defined]
    package.js = js  # type: ignore[attr-defined]
    yield package
    for name in [n for n in sys.modules if n == "mc" or n.startswith("mc.")]:
        del sys.modules[name]


def ok(data: dict[str, Any]) -> dict[str, Any]:
    return {"ok": True, "data": data, "error": None}


POSITION = {"x": 1.5, "y": 64.0, "z": -2.0, "yaw": 90.0, "pitch": 0.0}


def test_sends_the_command_with_the_access_token(mc: types.ModuleType) -> None:
    FakeXhr.script = [("/api/execute", 200, ok(POSITION), {})]

    assert mc.get_player_pos() == (1.5, 64.0, -2.0, 90.0, 0.0)
    request = FakeXhr.sent[0]
    assert request["headers"]["Authorization"] == "Bearer old-token"
    assert json.loads(request["body"]) == {"type": "player", "name": "position", "args": {}}


def test_renews_an_expired_token_and_repeats_the_command(mc: types.ModuleType) -> None:
    FakeXhr.script = [
        ("/api/execute", 401, {"ok": False, "data": None, "error": "Access token has expired"}, {}),
        ("/api/auth/refresh", 200, {"access_token": "new-token", "token_type": "bearer"}, {}),
        ("/api/execute", 200, ok({"changed": True}), {}),
    ]

    mc.place(0, 64, 0, "stone")

    assert FakeXhr.sent[2]["headers"]["Authorization"] == "Bearer new-token"
    assert mc.js.mcToken == "new-token"


def test_a_signed_out_browser_gets_a_clear_error(mc: types.ModuleType) -> None:
    FakeXhr.script = [
        ("/api/execute", 401, {"ok": False, "data": None, "error": "Access token has expired"}, {}),
        ("/api/auth/refresh", 401, {"ok": False, "data": None, "error": "Signed out"}, {}),
    ]

    with pytest.raises(mc.MCError, match="sign in again"):
        mc.place(0, 64, 0, "stone")


def test_renews_only_once_per_call(mc: types.ModuleType) -> None:
    unauthorized = ("/api/execute", 401, {"ok": False, "data": None, "error": "Invalid access token"}, {})
    FakeXhr.script = [
        unauthorized,
        ("/api/auth/refresh", 200, {"access_token": "new-token"}, {}),
        unauthorized,
    ]

    with pytest.raises(mc.MCError, match="sign in again"):
        mc.place(0, 64, 0, "stone")


def test_waits_and_repeats_when_the_queue_is_full(mc: types.ModuleType) -> None:
    FakeXhr.script = [
        ("/api/execute", 429, {"ok": False, "data": {"code": "queue_full"}, "error": "Too many"}, {"Retry-After": "2"}),
        ("/api/execute", 200, ok({"changed": 27, "volume": 27}), {}),
    ]

    mc.fill(0, 64, 0, 2, 66, 2, "glass")

    assert mc.waits == [2000]


def test_a_refused_command_raises_with_the_details(mc: types.ModuleType) -> None:
    FakeXhr.script = [("/api/execute", 422, {
        "ok": False, "error": "Invalid request",
        "data": {"errors": [{"loc": ["body", "world", "place", "args", "x"], "msg": "Input should be a valid integer"}]},
    }, {})]

    with pytest.raises(mc.MCError, match="Invalid request: x: Input should be a valid integer"):
        mc.place(0, 64, 0, "stone")


def test_player_functions_take_no_nick(mc: types.ModuleType) -> None:
    FakeXhr.script = [
        ("/api/execute", 200, ok({"player": "Steve"}), {}),
        ("/api/execute", 200, ok({"player": "Steve"}), {}),
    ]

    mc.teleport(1.7, 64.2, -0.5)
    mc.message(42)

    assert json.loads(FakeXhr.sent[0]["body"])["args"] == {"x": 1, "y": 64, "z": -1}
    assert json.loads(FakeXhr.sent[1]["body"])["args"] == {"text": "42"}


def test_get_block_returns_the_short_id(mc: types.ModuleType) -> None:
    FakeXhr.script = [
        ("/api/execute", 200, ok({"block": "minecraft:grass_block"}), {}),
        ("/api/execute", 200, ok({"block": "othermod:ruby_block"}), {}),
    ]

    assert mc.get_block(0.9, 64, -0.1) == "grass_block"
    assert mc.get_block(0, 64, 0) == "othermod:ruby_block"
    assert json.loads(FakeXhr.sent[0]["body"])["args"] == {"x": 0, "y": 64, "z": -1}
