"""Runs a generated McConstructor program against the real ``mc`` module, with a fake server.

Used by run.test.js: reads JSON from stdin and prints JSON to stdout.

Input:
    code: the program (main.py).
    responses: command ("world.get_block") -> {"data": {...}} for a success, or
        {"status": 400, "error": "...", "code": "unknown_block"} for a refusal.
        Commands without a response succeed with empty data.
    max_requests: optional; the program is stopped, as by the Stop button, when it
        sends one more command than this. For programs that run forever.

Output:
    requests: the commands the program sent, in order: {"type", "name", "args"}.
    output: what it printed.
    error: atlantic_school._report.describe() of the exception that ended it, or null.
    stopped: whether max_requests stopped it.
    slept: how long the scheduler slept each time all scripts were pausing, in
        seconds; the clock is fake and moves only then, so pauses take no time.

Run as ``python -I run_program.py <path to pylib>``: the browser modules (``js``,
``pyodide``) are faked the way the worker provides them.
"""

import contextlib
import io
import json
import sys
import types
from typing import Any, ClassVar

ENTRY = "main.py"
PRELUDE = "import atlantic_school as mc\n"


class Stopped(BaseException):
    """The program sent more commands than allowed: like Stop, not an error of the program."""


class FakeClock:
    """The scheduler's clock: moves only when the scheduler sleeps."""

    def __init__(self) -> None:
        self.now = 0.0
        self.slept: list[float] = []

    def __call__(self) -> float:
        return self.now

    def sleep(self, seconds: float) -> None:
        self.slept.append(round(seconds, 6))
        self.now += seconds


class FakeXhr:
    """A synchronous XMLHttpRequest answered from the responses."""

    responses: ClassVar[dict[str, dict[str, Any]]] = {}
    requests: ClassVar[list[dict[str, Any]]] = []
    max_requests: int | None = None

    def __init__(self) -> None:
        self.status = 0
        self.responseText = ""
        self.timeout = 0

    @classmethod
    def new(cls) -> "FakeXhr":
        return cls()

    def open(self, method: str, url: str, is_async: bool) -> None:
        self.url = url

    def setRequestHeader(self, name: str, value: str) -> None:
        pass

    def getResponseHeader(self, name: str) -> None:
        return None

    def send(self, body: str | None = None) -> None:
        request = json.loads(body or "{}")
        if self.max_requests is not None and len(self.requests) >= self.max_requests:
            raise Stopped
        self.requests.append(request)
        if self.url == "/api/events":
            events = self.responses.get("events", {}).get("batch", []) if request["cursor"] == 0 else []
            self.status = 200
            self.responseText = json.dumps(
                {
                    "ok": True,
                    "data": {
                        "cursor": 0 if request["cursor"] is None else 1,
                        "events": events,
                    },
                }
            )
            return
        answer = self.responses.get(f"{request['type']}.{request['name']}", {})
        self.status = answer.get("status", 200)
        if self.status == 200:
            result = {"ok": True, "data": answer.get("data", {}), "error": None}
        else:
            result = {
                "ok": False,
                "data": {"code": answer.get("code")},
                "error": answer.get("error", "Refused"),
            }
        self.responseText = json.dumps(result)


def fake_browser() -> None:
    """Puts the modules the worker provides into sys.modules."""
    js = types.ModuleType("js")
    js.XMLHttpRequest = FakeXhr  # type: ignore[attr-defined]
    js.Atomics = types.SimpleNamespace(wait=lambda *args: None)  # type: ignore[attr-defined]
    js.interruptState = object()  # type: ignore[attr-defined]
    js.mcToken = "token"  # type: ignore[attr-defined]
    pyodide_js = types.ModuleType("pyodide_js")
    pyodide_js.checkInterrupt = lambda: None  # type: ignore[attr-defined]
    ffi = types.ModuleType("pyodide.ffi")
    ffi.JsException = type("JsException", (Exception,), {})  # type: ignore[attr-defined]
    sys.modules.update(
        {"js": js, "pyodide_js": pyodide_js, "pyodide": types.ModuleType("pyodide"), "pyodide.ffi": ffi}
    )


def main() -> None:
    sys.path.insert(0, sys.argv[1])
    job = json.loads(sys.stdin.buffer.read())
    fake_browser()
    FakeXhr.responses = job.get("responses", {})
    FakeXhr.max_requests = job.get("max_requests")

    from atlantic_school import _scripts
    from atlantic_school._legacy import alias_mc
    from atlantic_school._report import describe

    alias_mc()

    clock = FakeClock()
    _scripts._clock = clock
    _scripts._sleep = clock.sleep

    scope: dict[str, Any] = {"__name__": "__main__"}
    printed = io.StringIO()
    error = None
    stopped = False
    with contextlib.redirect_stdout(printed):
        try:
            exec(PRELUDE, scope)
            exec(compile(job["code"], ENTRY, "exec"), scope)
        except Stopped:
            stopped = True
        except Exception as exc:  # noqa: BLE001 - the student's program may raise anything
            error = describe(exc, ENTRY)
    result = {
        "requests": FakeXhr.requests,
        "output": printed.getvalue(),
        "error": error,
        "stopped": stopped,
        "slept": clock.slept,
    }
    sys.stdout.buffer.write(json.dumps(result, ensure_ascii=False).encode("utf-8"))


if __name__ == "__main__":
    main()
