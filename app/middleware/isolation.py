"""Cross-origin isolation headers for the IDE page.

``SharedArrayBuffer`` exists only in a crossOriginIsolated page; the IDE needs it
for Stop (Pyodide interrupt buffer) and for ``wait()`` (``Atomics.wait``).
Resources from the CDN are loaded in CORS mode (crossorigin attribute,
module imports), so they pass ``require-corp``.
"""

from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

ISOLATION_HEADERS: dict[str, str] = {
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Embedder-Policy": "require-corp",
}
"""Headers that make a page crossOriginIsolated."""


class IsolationMiddleware:
    """Add the cross-origin isolation headers to every HTTP response.

    Every response gets them, not only the page: the worker script needs
    them as well, or the worker is not isolated and has no ``SharedArrayBuffer``.

    A plain ASGI middleware, not ``BaseHTTPMiddleware``: it only edits the
    response start, so streamed and file responses pass through unchanged.

    Attributes:
        app: The wrapped ASGI application.
    """

    def __init__(self, app: ASGIApp) -> None:
        """Wrap the application.

        Args:
            app: The ASGI application to wrap.
        """
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        """Pass the request on and add the headers to its response.

        Args:
            scope: Connection scope; only ``http`` responses get the headers.
            receive: ASGI receive channel.
            send: ASGI send channel.
        """
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def send_with_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                for name, value in ISOLATION_HEADERS.items():
                    headers[name] = value
            await send(message)

        await self.app(scope, receive, send_with_headers)
