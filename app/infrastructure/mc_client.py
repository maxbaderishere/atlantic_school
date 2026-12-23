"""WebSocket client for the Minecraft server plugin."""

import asyncio
import itertools
import json
import logging
from collections.abc import Awaitable, Callable
from typing import Any

from websockets.asyncio.client import ClientConnection, connect
from websockets.exceptions import ConnectionClosed, InvalidHandshake, InvalidURI

from app.core.exceptions import (
    PluginActionError,
    PluginAuthError,
    PluginConnectionError,
    PluginError,
)

logger = logging.getLogger(__name__)

EventHandler = Callable[[str, dict[str, Any]], Awaitable[None]]
"""Receives the name and the data of an event the plugin sent on its own."""

ConnectHandler = Callable[[], Awaitable[None]]
"""Runs after the client connected to the plugin and authenticated."""

_AUTH_ACTION = "auth"


class McClient:
    """Client for the Minecraft server plugin over one WebSocket connection.

    Requests can run in parallel: each one carries an ``id``, and a background
    task matches the plugin's responses to the waiting requests by that ``id``.
    The client connects on the first request and reconnects on the next
    request after the connection breaks.
    """

    def __init__(self, url: str, token: str, timeout: float = 5.0) -> None:
        """Store the connection settings; nothing is connected yet.

        Args:
            url: Address of the plugin, for example ``ws://mc:8765``.
            token: Token the plugin expects in the ``auth`` request.
            timeout: Seconds to wait for the connection and for each response.
        """
        self._url = url
        self._token = token
        self._timeout = timeout
        self._ws: ClientConnection | None = None
        self._reader: asyncio.Task[None] | None = None
        self._pending: dict[int, asyncio.Future[dict[str, Any]]] = {}
        self._connect_lock = asyncio.Lock()
        self._ids = itertools.count(1)
        self._event_handler: EventHandler | None = None
        self._connect_handler: ConnectHandler | None = None
        self._event_tasks: set[asyncio.Task[None]] = set()

    async def request(
        self,
        action: str,
        args: dict[str, Any] | None = None,
        owner: str | None = None,
        player: str | None = None,
        plot: dict[str, Any] | None = None,
        timeout: float | None = None,
    ) -> dict[str, Any]:
        """Run an action in the plugin and return its data.

        Args:
            action: Action name, for example ``world.get_block``.
            args: Action arguments.
            owner: Public id of the user the action runs for: the plugin keeps
                a queue per owner and serves the queues round robin.
            player: Minecraft nick of that user: the plugin marks the blocks
                their code places as theirs.
            plot: Plot of that user as ``{"world", "gx", "gz"}``: the plugin
                limits the action to it.
            timeout: Seconds to wait for this response, for an action that
                takes longer than a command; the client's own by default.

        Returns:
            The ``data`` of the plugin's response; empty if it sent none.

        Raises:
            PluginConnectionError: The plugin could not be reached, the
                connection broke or the response did not come in time.
            PluginAuthError: The plugin rejected the token.
            PluginActionError: The plugin could not carry out the action.
        """
        ws = await self._ensure_connected()
        return await self._call(ws, action, args or {}, owner, player, plot, timeout)

    async def connect(self) -> None:
        """Open and authenticate a session without sending a game command."""
        await self._ensure_connected()

    async def close(self) -> None:
        """Cancel running event handlers and close the connection, if there is one."""
        tasks = list(self._event_tasks)
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        async with self._connect_lock:
            ws, reader = self._ws, self._reader
            self._ws = self._reader = None
            if ws is not None:
                await ws.close()
            if reader is not None:
                await reader

    async def _ensure_connected(self) -> ClientConnection:
        """Return the open connection, connecting and authenticating if needed.

        The lock makes parallel requests share one new connection.
        """
        async with self._connect_lock:
            if self._ws is not None:
                return self._ws

            try:
                ws = await connect(self._url, open_timeout=self._timeout)
            except (OSError, TimeoutError, InvalidHandshake, InvalidURI) as err:
                raise PluginConnectionError(f"Cannot connect to plugin: {err}") from err

            reader = asyncio.create_task(self._read(ws))
            try:
                await self._call(ws, _AUTH_ACTION, {"token": self._token})
            except PluginActionError as err:
                await self._discard(ws, reader)
                raise PluginAuthError("Plugin rejected the API token") from err
            except BaseException:
                await self._discard(ws, reader)
                raise

            self._ws, self._reader = ws, reader
            logger.info("Connected to plugin at %s", self._url)
            self._on_connect()
            return ws

    async def _call(
        self,
        ws: ClientConnection,
        action: str,
        args: dict[str, Any],
        owner: str | None = None,
        player: str | None = None,
        plot: dict[str, Any] | None = None,
        timeout: float | None = None,
    ) -> dict[str, Any]:
        """Send one request and wait for the response with the same ``id``."""
        request_id = next(self._ids)
        message: dict[str, Any] = {"id": request_id, "action": action, "args": args}
        if owner is not None:
            message["owner"] = owner
        if player is not None:
            message["player"] = player
        if plot is not None:
            message["plot"] = plot
        future: asyncio.Future[dict[str, Any]] = asyncio.get_running_loop().create_future()
        self._pending[request_id] = future
        try:
            await ws.send(json.dumps(message))
            response = await asyncio.wait_for(future, timeout or self._timeout)
        except ConnectionClosed as err:
            raise PluginConnectionError("Connection to plugin closed") from err
        except TimeoutError as err:
            raise PluginConnectionError(f"Plugin did not answer '{action}' in time") from err
        finally:
            self._pending.pop(request_id, None)

        if response.get("ok"):
            data = response.get("data")
            return data if isinstance(data, dict) else {}
        error = response.get("error") or {}
        raise PluginActionError(
            code=str(error.get("code", "unknown")),
            detail=str(error.get("message", "Plugin returned an error")),
        )

    async def _read(self, ws: ClientConnection) -> None:
        """Read messages until the connection closes, then fail waiting requests."""
        try:
            async for raw in ws:
                self._dispatch(raw)
        except ConnectionClosed:
            pass
        finally:
            if self._ws is ws:
                self._ws = self._reader = None
                logger.warning("Connection to plugin lost")
            for future in self._pending.values():
                if not future.done():
                    future.set_exception(PluginConnectionError("Connection to plugin lost"))

    def _dispatch(self, raw: str | bytes) -> None:
        """Hand a message to the request waiting for it, or to the event handler."""
        try:
            message = json.loads(raw)
        except ValueError:
            logger.warning("Plugin sent a message that is not JSON")
            return
        if not isinstance(message, dict):
            logger.warning("Plugin sent a message that is not a JSON object")
            return

        if "id" in message:
            future = self._pending.get(message["id"])
            if future is None or future.done():
                logger.warning("Plugin answered request %s, which no longer waits", message["id"])
                return
            future.set_result(message)
        elif "event" in message:
            self._on_event(message)
        else:
            logger.warning("Plugin sent a message with neither id nor event")

    def set_event_handler(self, handler: EventHandler) -> None:
        """Set the coroutine that receives the events the plugin sends on its own.

        Args:
            handler: Called with the event name and its data; one task per event.
        """
        self._event_handler = handler

    def set_connect_handler(self, handler: ConnectHandler) -> None:
        """Set the coroutine that runs after each successful connection and ``auth``.

        It runs in a separate task, not under the connection lock: the handler
        usually sends a request itself and would wait for that lock forever.

        Args:
            handler: Called without arguments; its failure is only logged.
        """
        self._connect_handler = handler

    def _on_connect(self) -> None:
        """Start the connect handler, if there is one, in its own task."""
        if self._connect_handler is None:
            return
        task = asyncio.create_task(self._run_connect_handler(self._connect_handler))
        self._event_tasks.add(task)
        task.add_done_callback(self._event_tasks.discard)

    @staticmethod
    async def _run_connect_handler(handler: ConnectHandler) -> None:
        """Run the connect handler; its failure must not break the connection."""
        try:
            await handler()
        except Exception:
            logger.exception("Handler of the plugin connection failed")

    async def keep_connected(self, interval: float) -> None:
        """Keep the connection open so plugin events arrive without any requests.

        Runs until cancelled. A failed attempt is logged once per series of failures.

        Args:
            interval: Seconds between two checks of the connection.
        """
        failing = False
        while True:
            try:
                await self._ensure_connected()
                failing = False
            except PluginError as err:
                if not failing:
                    logger.warning("Cannot keep the plugin connection: %s", err)
                failing = True
            await asyncio.sleep(interval)

    def _on_event(self, message: dict[str, Any]) -> None:
        """Hand an event the plugin sent on its own to the event handler."""
        name = message.get("event")
        if not isinstance(name, str):
            logger.warning("Plugin sent an event without a name")
            return
        data = message.get("data")
        if self._event_handler is None:
            logger.debug("Plugin event ignored: %s", name)
            return
        task = asyncio.create_task(
            self._run_handler(self._event_handler, name, data if isinstance(data, dict) else {})
        )
        self._event_tasks.add(task)
        task.add_done_callback(self._event_tasks.discard)

    @staticmethod
    async def _run_handler(handler: EventHandler, name: str, data: dict[str, Any]) -> None:
        """Run the event handler; its failure must not break the connection."""
        try:
            await handler(name, data)
        except Exception:
            logger.exception("Handler of the plugin event '%s' failed", name)

    @staticmethod
    async def _discard(ws: ClientConnection, reader: asyncio.Task[None]) -> None:
        """Close a connection that never became the active one."""
        await ws.close()
        await reader
