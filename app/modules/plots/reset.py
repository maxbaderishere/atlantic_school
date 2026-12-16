"""Puts a student's plot back the way it was given out: the "Clear plot" button of the IDE."""

import logging

from redis.asyncio import Redis
from redis.exceptions import RedisError

from app.core.exceptions import PlotResetCooldownError, PluginError
from app.infrastructure.protocols import Mc
from app.modules.auth.tokens import User
from app.modules.plots.service import Plot

logger = logging.getLogger(__name__)


class PlotReset:
    """Asks the plugin to reset a plot, at most once per cooldown for each user.

    The plugin cancels the user's waiting commands, pastes the default plot
    (Core, FastAsyncWorldEdit) and removes what the user's code left there;
    the answer comes once all of it is done. The cooldown is a Redis key per
    user that expires by itself. A reset the plugin could not do frees the
    cooldown, so the student may try again at once. Without Redis the reset
    runs unlimited and a warning is logged, as the queue limit does.
    """

    def __init__(
        self,
        plugin: Mc,
        redis: Redis,
        cooldown: int,
        timeout: float,
        key_prefix: str = "mcide:plot-reset:",
    ) -> None:
        """Store the dependencies.

        Args:
            plugin: Client that runs actions in the plugin.
            redis: Redis client that keeps the cooldowns.
            cooldown: Seconds between two resets of one user.
            timeout: Seconds to wait for the plugin's answer.
            key_prefix: Prefix of the per-user keys.
        """
        self._plugin = plugin
        self._redis = redis
        self._cooldown = cooldown
        self._timeout = timeout
        self._prefix = key_prefix

    async def reset(self, user: User, plot: Plot) -> None:
        """Reset the user's plot and wait until it is done.

        Args:
            user: The student whose plot it is.
            plot: Their plot, from the database.

        Raises:
            PlotResetCooldownError: The user reset their plot less than the
                cooldown ago.
            PluginActionError: The plugin could not reset the plot, or the student
                is not in the game (``player_not_found``).
            PluginConnectionError: The plugin could not be reached or did not
                answer in time.
        """
        key = f"{self._prefix}{user.id}"
        await self._start_cooldown(key)
        try:
            await self._plugin.request(
                "plot.reset",
                plot.as_args() | {"player": user.nick},
                owner=user.public_id,
                player=user.nick,
                timeout=self._timeout,
            )
        except PluginError:
            await self._end_cooldown(key)
            raise

    async def _start_cooldown(self, key: str) -> None:
        try:
            started = await self._redis.set(key, "1", nx=True, ex=self._cooldown)
            if started:
                return
            left = await self._redis.ttl(key)
        except RedisError:
            logger.warning("Redis is unavailable: plot reset runs without its cooldown", exc_info=True)
            return
        raise PlotResetCooldownError(
            "You have just cleared your plot: wait a little before the next time",
            retry_after=max(1, left),
        )

    async def _end_cooldown(self, key: str) -> None:
        try:
            await self._redis.delete(key)
        except RedisError:
            logger.warning("Redis is unavailable: the plot reset cooldown stays", exc_info=True)
