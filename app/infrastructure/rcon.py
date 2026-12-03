"""Asynchronous client for the Minecraft RCON protocol."""

import asyncio
import itertools
import logging
import struct

from src.exceptions import RconAuthError, RconConnectionError

logger = logging.getLogger(__name__)

_LOGIN = 3
_COMMAND = 2
_AUTH_FAILED_ID = -1


class RconClient:
    """Async-клиент Minecraft RCON: одно соединение, запросы по очереди."""

    def __init__(self, host: str, port: int, password: str, timeout: float = 5.0) -> None:
        """Configure the client; the connection is opened lazily on first send.

        Args:
            host: RCON host of the Minecraft server.
            port: RCON port of the Minecraft server.
            password: RCON password used to log in.
            timeout: Seconds to wait for connecting and for each read.
        """
        self._host = host
        self._port = port
        self._password = password
        self._timeout = timeout
        self._reader: asyncio.StreamReader | None = None
        self._writer: asyncio.StreamWriter | None = None
        self._lock = asyncio.Lock()
        self._ids = itertools.count(1)

    async def send(self, command: str) -> str:
        """Send a console command and return the server's text response.

        Connects and logs in first if there is no open connection. On a
        network failure the connection is dropped, so the next call reconnects.

        Args:
            command: The console command, without the leading slash.

        Returns:
            The response body sent by the server.

        Raises:
            RconConnectionError: The server could not be reached or the
                connection broke during the request.
            RconAuthError: The server rejected the RCON password.
        """
        async with self._lock:  # RCON не умеет параллельные запросы в одном соединении
            try:
                if self._writer is None:
                    await self._connect()
                _, body = await self._exchange(_COMMAND, command)
                return body
            except (TimeoutError, OSError, asyncio.IncompleteReadError) as err:
                await self._close_connection()
                raise RconConnectionError(f"RCON request failed: {err}") from err

    async def close(self) -> None:
        """Close the connection, waiting for any request in progress."""
        async with self._lock:
            await self._close_connection()

    async def _connect(self) -> None:
        """Open the TCP connection and log in with the password.

        Raises:
            RconAuthError: The server rejected the password.
        """
        self._reader, self._writer = await asyncio.wait_for(
            asyncio.open_connection(self._host, self._port), self._timeout
        )
        request_id, _ = await self._exchange(_LOGIN, self._password)
        if request_id == _AUTH_FAILED_ID:
            await self._close_connection()
            raise RconAuthError("Wrong RCON password")
        logger.info("RCON connected to %s:%s", self._host, self._port)

    async def _exchange(self, packet_type: int, body: str) -> tuple[int, str]:
        """Write one packet and read the server's reply packet.

        Args:
            packet_type: RCON packet type (login or command).
            body: Packet body to send.

        Returns:
            The reply's request id and its decoded body.
        """
        assert self._reader is not None and self._writer is not None
        request_id = next(self._ids)
        payload = body.encode("utf-8") + b"\x00\x00"
        self._writer.write(struct.pack("<iii", len(payload) + 8, request_id, packet_type) + payload)
        await self._writer.drain()

        raw_len = await asyncio.wait_for(self._reader.readexactly(4), self._timeout)
        (length,) = struct.unpack("<i", raw_len)
        data = await asyncio.wait_for(self._reader.readexactly(length), self._timeout)
        response_id, _ = struct.unpack("<ii", data[:8])
        return response_id, data[8:-2].decode("utf-8")

    async def _close_connection(self) -> None:
        """Close the socket, if open, and forget the reader and writer."""
        if self._writer is not None:
            self._writer.close()
            try:
                await self._writer.wait_closed()
            except OSError:
                pass
        self._reader = self._writer = None
