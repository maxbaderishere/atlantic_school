"""Keeps the Minecraft server's whitelist equal to the school's active users."""

import asyncio
import logging

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.repositories.users import UserRepository
from app.services.protocols import Mc
from src.exceptions import PluginError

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

    async def sync(self) -> None:
        """Read the active nicks and send them to the plugin; never raises plugin errors."""
        async with self._lock:
            async with self._sessions() as session:
                nicks = await UserRepository(session).active_nicks()
            try:
                await self._plugin.request("server.whitelist_sync", {"nicks": nicks})
            except PluginError as err:
                logger.warning("Cannot sync the whitelist: %s", err)
