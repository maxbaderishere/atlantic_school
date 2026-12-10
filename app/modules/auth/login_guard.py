"""Lock on repeated failed sign-ins, kept in Redis."""

import logging

from redis.asyncio import Redis
from redis.exceptions import RedisError

from app.core.exceptions import LoginThrottledError

logger = logging.getLogger(__name__)


class LoginGuard:
    """Counts failed sign-ins per username and refuses more after the limit.

    The count lives for ``lock_seconds`` after the first failure and is cleared
    by a successful sign-in. If Redis cannot be reached, sign-ins are not
    limited and a warning is logged.
    """

    def __init__(self, redis: Redis, max_failures: int, lock_seconds: int,
                 key_prefix: str = "mcide:login-failures:") -> None:
        """Store the guard settings.

        Args:
            redis: Redis client.
            max_failures: Failures allowed before the lock.
            lock_seconds: How long failures are counted and the lock lasts.
            key_prefix: Prefix of the per-username keys.
        """
        self._redis = redis
        self._max_failures = max_failures
        self._lock_seconds = lock_seconds
        self._prefix = key_prefix

    async def check(self, username: str) -> None:
        """Refuse the attempt if the username is locked.

        Raises:
            LoginThrottledError: Too many failures; ``retry_after`` says how long to wait.
        """
        key = self._prefix + username
        try:
            failures = await self._redis.get(key)
            if failures is None or int(failures) < self._max_failures:
                return
            ttl = await self._redis.ttl(key)
        except RedisError as err:
            logger.warning("Sign-in limit skipped, Redis failed: %s", err)
            return
        raise LoginThrottledError(
            "Too many failed sign-ins, try again later",
            retry_after=max(int(ttl), 1),
        )

    async def failed(self, username: str) -> None:
        """Count a failed attempt."""
        key = self._prefix + username
        try:
            async with self._redis.pipeline(transaction=True) as pipe:
                pipe.incr(key)
                pipe.expire(key, self._lock_seconds, nx=True)
                await pipe.execute()
        except RedisError as err:
            logger.warning("Could not count a failed sign-in: %s", err)

    async def succeeded(self, username: str) -> None:
        """Forget the failures after a successful sign-in."""
        try:
            await self._redis.delete(self._prefix + username)
        except RedisError as err:
            logger.warning("Could not clear failed sign-ins: %s", err)
