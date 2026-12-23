"""Transport to the API: the one place in the package that sends requests.

Runs in the Pyodide worker, so a synchronous XHR is allowed: the student's code
gets the result right away, without ``await``.
"""

import base64
import json
from typing import Any

import js
from js import XMLHttpRequest
from pyodide.ffi import JsException  # type: ignore

from atlantic_school import _journal
from atlantic_school._errors import MCError, to_student
from atlantic_school.utils import wait

__all__: list[str] = []

_URL = "/api/execute"
_REFRESH_URL = "/api/auth/refresh"
_TIMEOUT_MS = 15_000
"""Longer than the API's own wait for the plugin (connect + response), so the API answers first."""
_MAX_ATTEMPTS = 10
"""Requests sent for one call while the API answers 429."""
_DEFAULT_RETRY_AFTER = 1.0
_TOO_MANY_REQUESTS = 429
_UNAUTHORIZED = 401
_UNPROCESSABLE = 422
_SERVICE_UNAVAILABLE = 503
_STATUS_CODES = {_UNPROCESSABLE: "invalid_argument", _SERVICE_UNAVAILABLE: "unavailable"}
"""Error code for a failed result whose body names none, by HTTP status."""
_TOKEN_GLOBAL = "mcToken"
"""Name of the worker global with the access token; py-worker.js sets it from the page."""


def execute(type_: str, name: str, args: dict[str, Any]) -> Any:
    """Run a command on the server and return its data.

    Failures travel inside as the internal ``MCError``; the student gets the matching error of
    ``mc.errors`` (``_errors.to_student``), without the internal one in the traceback.

    Args:
        type_: Command group, such as ``"world"`` or ``"player"``.
        name: Command name within the group, such as ``"position"``.
        args: Command arguments, as the API expects them.

    Returns:
        The ``data`` of the result: a dict, or ``None`` for commands that return nothing.

    Raises:
        MinecraftError: The server refused the command, could not be reached, the IDE is not
            signed in, or the queue stayed full for every attempt; a subclass by the code.
    """
    data = _post(_URL, {"type": type_, "name": name, "args": args})
    _journal.record(type_, name, args)
    return data


def poll_events(cursor: int | None) -> dict[str, Any]:
    """Fetch actions after this run's cursor, or start listening with a fresh cursor."""
    return _post("/api/events", {"cursor": cursor})


def _post(url: str, payload: dict[str, Any]) -> Any:
    """Send a worker request with the same token renewal and error mapping for commands and events."""
    try:
        return _request(url, json.dumps(payload))
    except MCError as error:
        raise to_student(error) from None


def _request(url: str, body: str) -> Any:
    renewed = False
    for _ in range(_MAX_ATTEMPTS):
        xhr = _send(url, body)
        if xhr.status == _UNAUTHORIZED:
            # The access token lives minutes; the refresh cookie gives a new one once per call
            if renewed or not _renew_token():
                raise MCError("Signed out: sign in again and run the program once more", code="signed_out")
            renewed = True
            continue
        if xhr.status != _TOO_MANY_REQUESTS:
            return _result(xhr)
        wait(_retry_after(xhr))
    raise MCError("Too many commands at once: add mc.wait() to your loop", code="queue_full")


def _send(url: str, body: str) -> Any:
    """Send the request and wait for the response.

    Args:
        url: API endpoint.
        body: JSON body of the request.

    Returns:
        The finished ``XMLHttpRequest``.

    Raises:
        MCError: The network failed or the server did not answer in time.
    """
    xhr = XMLHttpRequest.new()
    xhr.open("POST", url, False)
    xhr.timeout = _TIMEOUT_MS
    xhr.setRequestHeader("Content-Type", "application/json")
    token = _token()
    if token:
        xhr.setRequestHeader("Authorization", f"Bearer {token}")
    try:
        xhr.send(body)
    except JsException:
        # A synchronous XHR throws on network errors and timeouts instead of returning status 0
        raise MCError("Server is unavailable", code="unavailable") from None
    return xhr


def _renew_token() -> bool:
    """Get a new access token with the refresh cookie and keep it for the next requests.

    The worker's requests are same-origin, so the browser sends the HttpOnly cookie itself.
    The cookie belongs to whoever signed in last, maybe in another tab: a token of another
    student is not taken, or the program's commands would go to that student's plot.

    Returns:
        True when a new token of the same student was stored.
    """
    xhr = XMLHttpRequest.new()
    xhr.open("POST", _REFRESH_URL, False)
    xhr.timeout = _TIMEOUT_MS
    try:
        xhr.send()
    except JsException:
        return False
    if xhr.status != 200:
        return False
    try:
        token = json.loads(xhr.responseText)["access_token"]
    except (ValueError, KeyError, TypeError):
        return False
    student = _student(_token())
    if student is None or _student(token) != student:
        return False
    setattr(js, _TOKEN_GLOBAL, token)
    return True


def _student(token: Any) -> str | None:
    """Return whom the access token names (its ``sub`` claim), or None when it cannot be read.

    Only compares two tokens the server gave this browser; the server checks them itself.
    """
    try:
        payload = token.split(".")[1]
        claims = json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
        student = claims["sub"]
    except (AttributeError, IndexError, KeyError, TypeError, ValueError):
        return None
    return student if isinstance(student, str) else None


def _token() -> str | None:
    """Return the access token the page gave the worker, or None when there is none."""
    token = getattr(js, _TOKEN_GLOBAL, None)
    return token if isinstance(token, str) else None


def _result(xhr: Any) -> Any:
    """Turn the response into the command's data.

    The API sends a ``CommandResult`` body with every status, errors included,
    so the outcome is read from ``ok``, not from the HTTP status.

    Args:
        xhr: The finished request.

    Returns:
        The ``data`` of a successful result.

    Raises:
        MCError: The result is not ok, or the body is not a ``CommandResult``.
    """
    try:
        result = json.loads(xhr.responseText)
    except ValueError:
        result = None
    if not isinstance(result, dict) or "ok" not in result:
        raise MCError(f"Unexpected server response (HTTP {xhr.status})", code="unavailable")
    if result["ok"]:
        return result.get("data")
    raise _error(result, xhr.status)


def _error(result: dict[str, Any], status: int) -> MCError:
    """Build the error of a failed result.

    For a validation error (422) the API puts the details in ``data.errors``;
    they are added to the message, because "Invalid request" alone does not
    tell the student what to fix, and the first one names ``field``.

    Args:
        result: The failed ``CommandResult``.
        status: HTTP status of the response.

    Returns:
        The ``MCError``, with the server's ``data.code`` or one derived from the status.
    """
    message = str(result.get("error") or "Command failed")
    raw = result.get("data")
    data: dict[str, Any] = raw if isinstance(raw, dict) else {}
    code = data.get("code") or _STATUS_CODES.get(status)
    errors = data.get("errors")
    if not errors:
        return MCError(message, code=code)
    details = "; ".join(f"{_field(e.get('loc', []))}: {e.get('msg', '')}" for e in errors)
    return MCError(f"{message}: {details}", code=code, field=_field(errors[0].get("loc", [])))


def _field(loc: list[Any]) -> str:
    """Name the argument a validation error is about.

    Args:
        loc: Error location from the API, such as ``["body", "player", "teleport", "args", "x"]``.

    Returns:
        The part after ``args`` (``"x"``), or the whole location when there is none.
    """
    parts = [str(p) for p in loc]
    if "args" in parts:
        parts = parts[parts.index("args") + 1 :]
    return ".".join(parts) or "request"


def _retry_after(xhr: Any) -> float:
    """Read how long to wait before repeating a request refused with 429.

    Args:
        xhr: The refused request.

    Returns:
        Seconds from the ``Retry-After`` header, or a default when it is missing or not a number.
    """
    header = xhr.getResponseHeader("Retry-After")
    try:
        return max(float(header), 0.0)
    except (TypeError, ValueError):
        return _DEFAULT_RETRY_AFTER
