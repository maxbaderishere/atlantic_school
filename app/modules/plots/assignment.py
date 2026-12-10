"""Hands a plot to a known player who joins the Minecraft server."""

import asyncio
import logging
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.exceptions import PluginError
from app.infrastructure.protocols import Mc
from app.modules.plots.service import PlotService
from app.modules.users.repository import UserRepository

logger = logging.getLogger(__name__)


class PlotAssignment:
    """Reacts to ``player.join``: gives the player a plot and tells the plugin.

    All database work runs under one ``asyncio.Lock``, so players joining together do not read
    the same free cells. The lock works in a single API process (uvicorn in the ``Dockerfile``
    runs without ``--workers``); with several processes replace it with ``pg_advisory_xact_lock``.
    The ``plot.assign`` request is sent after the lock is released.
    """

    def __init__(self, sessions: async_sessionmaker[AsyncSession], plugin: Mc) -> None:
        """Store the dependencies.

        Args:
            sessions: Opens a database session for each event.
            plugin: Client that sends ``plot.assign`` to the plugin.
        """
        self._sessions = sessions
        self._plugin = plugin
        self._lock = asyncio.Lock()

    async def handle(self, event: str, data: dict[str, Any]) -> None:
        """Handle an event of the plugin; events other than ``player.join`` are ignored.

        Args:
            event: Event name.
            data: Event data; ``player.join`` has ``uuid`` and ``nick``.
        """
        if event != "player.join":
            return
        uuid = data.get("uuid")
        nick = data.get("nick")
        if not isinstance(uuid, str) or not uuid or not isinstance(nick, str) or not nick:
            logger.warning("player.join without a uuid or a nick: %r", data)
            return
        async with self._lock:
            async with self._sessions() as session:
                user = await UserRepository(session).get_by_nick(nick)
                if user is None or not user.is_active:
                    logger.info("Player %s is not a known user, they stay in the lobby", nick)
                    return
                plot = await PlotService(session).assign(user.id)
                owner = str(user.public_id)
        try:
            await self._plugin.request("plot.assign", {"owner": owner, "uuid": uuid} | plot.as_args())
        except PluginError:
            logger.warning("Could not tell the plugin the plot of %s", nick, exc_info=True)
