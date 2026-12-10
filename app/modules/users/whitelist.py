"""Keeps the Minecraft server's whitelist equal to the school's active users."""

import asyncio
import logging
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.exceptions import PluginError
from app.infrastructure.protocols import Mc
from app.modules.users.repository import UserRepository

logger = logging.getLogger(__name__)


class WhitelistSync:
    """Sends the nicks of all active users to the plugin as the server's whitelist.

    Called whenever the API (re)connects to the plugin. The plugin always gets the
    full list, not a change: a missed or failed call is repaired by the next one,
    and the plugin needs no state of its own. A failure is only logged, because
    the next connection tries again.
    """

    def __init__(self, sessions: async_sessionmaker[AsyncSession], plugin: Mc) -> None:
        """Store the dependencies.

        Args:
            sessions: Opens a database session for each synchronization.
            plugin: Client that sends ``server.whitelist_sync`` to the plugin.
        """
        self._sessions = sessions
        self._plugin = plugin
        self._lock = asyncio.Lock()

    async def push(self) -> dict[str, Any]:
        """Read the active nicks and send them to the plugin.

        Returns:
            The plugin's answer (``added``, ``removed``) plus ``nicks``, the size
            of the list that was sent.

        Raises:
            PluginError: The plugin is unreachable or refused the request.
        """
        async with self._lock:
            async with self._sessions() as session:
                nicks = await UserRepository(session).active_nicks()
            data = await self._plugin.request("server.whitelist_sync", {"nicks": nicks})
            return {**data, "nicks": len(nicks)}

    async def sync(self) -> None:
        """Like ``push``, but a plugin failure is only logged, never raised."""
        try:
            await self.push()
        except PluginError as err:
            logger.warning("Cannot sync the whitelist: %s", err)
