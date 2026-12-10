"""Limit on the size of each user's command queue, kept in Redis.

A student's loop sends commands one after another; the plugin runs the users'
queues round robin, so one loop cannot starve the others. This limit caps how
many commands of one user may wait or run at the same time (several IDE tabs,
parallel requests). Past it the API answers 429 with ``Retry-After``, and the
``mc`` module waits and repeats the command.
"""

import logging
import math
import time
import uuid
from collections.abc import AsyncIterator
from contextlib import AbstractAsyncContextManager, asynccontextmanager
from typing import Protocol

from redis.asyncio import Redis
from redis.exceptions import RedisError

from app.core.exceptions import QueueFullError

logger = logging.getLogger(__name__)


class QueueLimiter(Protocol):
    """Admits a user's command only while the user's queue has room."""

    def slot(self, user_id: str) -> AbstractAsyncContextManager[None]:
        """Hold a place in the user's queue for the duration of the block.

        Args:
            user_id: Id of the user who sends the command.

        Raises:
            QueueFullError: On entering, when the queue is already full.
        """
        ...


class RedisQueueLimiter:
    """Counts each user's commands in flight in a Redis sorted set.

    One key per user; each command adds a member scored with its start time
    and removes it when it ends. A member older than ``entry_ttl`` is dropped
    as stale, so a crashed API process does not keep a place forever.

    If Redis cannot be reached, commands are let through and a warning is
    logged: the plugin limits each user's queue as well.
    """

    def __init__(
        self,
        redis: Redis,
        max_size: int,
        entry_ttl: float,
        retry_after: int,
        key_prefix: str = "mcide:queue:",
    ) -> None:
        """Store the limiter settings.

        Args:
            redis: Redis client.
            max_size: Most commands of one user at once.
            entry_ttl: Seconds after which a place counts as stale; longer than
                the longest command (the plugin timeout).
            retry_after: Seconds a refused client is told to wait.
            key_prefix: Prefix of the per-user keys.
        """
        self._redis = redis
        self._max_size = max_size
        self._entry_ttl = entry_ttl
        self._retry_after = retry_after
        self._prefix = key_prefix

    @asynccontextmanager
    async def slot(self, user_id: str) -> AsyncIterator[None]:
        """Hold a place in the user's queue for the duration of the block.

        Args:
            user_id: Id of the user who sends the command.

        Raises:
            QueueFullError: On entering, when the queue is already full.
        """
        key = self._prefix + user_id
        member = uuid.uuid4().hex
        admitted = await self._admit(key, member)
        if admitted is False:
            raise QueueFullError(
                f"Too many commands at once (limit {self._max_size})",
                retry_after=self._retry_after,
            )
        try:
            yield
        finally:
            if admitted:
                await self._release(key, member)

    async def _admit(self, key: str, member: str) -> bool | None:
        """Take a place in the queue.

        Returns:
            True when admitted, False when the queue is full, None when Redis
            failed and the command is let through without a place.
        """
        now = time.time()
        try:
            async with self._redis.pipeline(transaction=True) as pipe:
                pipe.zremrangebyscore(key, "-inf", now - self._entry_ttl)
                pipe.zadd(key, {member: now})
                pipe.zcard(key)
                pipe.expire(key, math.ceil(self._entry_ttl))
                _, _, size, _ = await pipe.execute()
        except RedisError as err:
            logger.warning("Queue limit skipped, Redis failed: %s", err)
            return None

        if size <= self._max_size:
            return True
        await self._release(key, member)
        return False

    async def _release(self, key: str, member: str) -> None:
        """Give the place back; a failure only logs, the entry expires anyway."""
        try:
            await self._redis.zrem(key, member)
        except RedisError as err:
            logger.warning("Could not release a queue place, it expires on its own: %s", err)
