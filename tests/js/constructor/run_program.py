"""Runs a generated McConstructor program against the real ``mc`` module, with a fake server.

Used by run.test.js: reads JSON from stdin and prints JSON to stdout.

Input:
    code: the program (main.py).
    responses: command ("world.get_block") -> {"data": {...}} for a success, or
        {"status": 400, "error": "...", "code": "unknown_block"} for a refusal.
        Commands without a response succeed with empty data.

Output:
    requests: the commands the program sent, in order: {"type", "name", "args"}.
    output: what it printed.
    error: mc._report.describe() of the exception that ended it, or null.

Run as ``python -I run_program.py <path to pylib>``: the browser modules (``js``,
``pyodide``) are faked the way the worker provides them.
"""

import contextlib
import io
import json
import sys
import types
from typing import Any

ENTRY = "main.py"
PRELUDE = "import mc\nfrom mc import *\n"


class FakeXhr:
    """A synchronous XMLHttpRequest answered from the responses."""

    responses: dict[str, dict[str, Any]] = {}
    requests: list[dict[str, Any]] = []

    def __init__(self) -> None:
        self.status = 0
        self.responseText = ""
        self.timeout = 0

    @classmethod
    def new(cls) -> "FakeXhr":
        return cls()

    def open(self, method: str, url: str, is_async: bool) -> None:
        self.url = url

    def setRequestHeader(self, name: str, value: str) -> None:  # noqa: N802 (JS API)
        pass

    def getResponseHeader(self, name: str) -> None:  # noqa: N802 (JS API)
        return None

    def send(self, body: str | None = None) -> None:
        request = json.loads(body or "{}")
        self.requests.append(request)
        answer = self.responses.get(f"{request['type']}.{request['name']}", {})
        self.status = answer.get("status", 200)
        if self.status == 200:
            result = {"ok": True, "data": answer.get("data", {}), "error": None}
        else:
            result = {"ok": False, "data": {"code": answer.get("code")}, "error": answer.get("error", "Refused")}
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
    sys.modules.update({"js": js, "pyodide_js": pyodide_js, "pyodide": types.ModuleType("pyodide"), "pyodide.ffi": ffi})


def main() -> None:
    sys.path.insert(0, sys.argv[1])
    job = json.loads(sys.stdin.buffer.read())
    fake_browser()
    FakeXhr.responses = job.get("responses", {})

    from mc._report import describe

    scope: dict[str, Any] = {"__name__": "__main__"}
    printed = io.StringIO()
    error = None
    with contextlib.redirect_stdout(printed):
        try:
            exec(PRELUDE, scope)
            exec(compile(job["code"], ENTRY, "exec"), scope)
        except Exception as exc:  # the student's program may raise anything
            error = describe(exc, ENTRY)
    result = {"requests": FakeXhr.requests, "output": printed.getvalue(), "error": error}
    sys.stdout.buffer.write(json.dumps(result, ensure_ascii=False).encode("utf-8"))


if __name__ == "__main__":
    main()
