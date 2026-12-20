"""The per-user queue limit in Redis."""

import time
from contextlib import AsyncExitStack
from typing import Self

import pytest
from fakeredis.aioredis import FakeRedis
from redis.exceptions import ConnectionError as RedisConnectionError

from app.core.exceptions import QueueFullError
from app.modules.execution.queue_limiter import RedisQueueLimiter

KEY = "mcide:queue:7"


async def test_admits_up_to_the_limit_then_refuses(redis: FakeRedis) -> None:
    limiter = RedisQueueLimiter(redis, max_size=3, entry_ttl=10.0, retry_after=2)

    async with AsyncExitStack() as stack:
        for _ in range(3):
            await stack.enter_async_context(limiter.slot("7"))
        with pytest.raises(QueueFullError) as refused:
            await stack.enter_async_context(limiter.slot("7"))

        assert refused.value.retry_after == 2
        assert await redis.zcard(KEY) == 3, "a refused command keeps no place"

    assert await redis.zcard(KEY) == 0


async def test_gives_the_place_back_when_the_command_fails(redis: FakeRedis) -> None:
    limiter = RedisQueueLimiter(redis, max_size=1, entry_ttl=10.0, retry_after=1)

    with pytest.raises(RuntimeError):
        async with limiter.slot("7"):
            raise RuntimeError("plugin failed")

    async with limiter.slot("7"):
        pass


async def test_stale_places_are_dropped(redis: FakeRedis) -> None:
    limiter = RedisQueueLimiter(redis, max_size=1, entry_ttl=10.0, retry_after=1)
    # Left by a crashed process long ago
    await redis.zadd(KEY, {"crashed": time.time() - 60})

    async with limiter.slot("7"):
        assert await redis.zcard(KEY) == 1


async def test_the_key_expires_on_its_own(redis: FakeRedis) -> None:
    limiter = RedisQueueLimiter(redis, max_size=1, entry_ttl=10.0, retry_after=1)

    async with limiter.slot("7"):
        assert 0 < await redis.ttl(KEY) <= 10


class BrokenRedis:
    """A Redis that cannot be reached."""

    def pipeline(self, transaction: bool = True) -> BrokenRedis:
        return self

    async def __aenter__(self) -> Self:
        raise RedisConnectionError("Redis is down")

    async def __aexit__(self, *exc: object) -> None:
        return None


async def test_lets_commands_through_when_redis_is_down() -> None:
    limiter = RedisQueueLimiter(BrokenRedis(), max_size=1, entry_ttl=10.0, retry_after=1)  # type: ignore[arg-type]

    async with limiter.slot("7"), limiter.slot("7"):
        pass  # the plugin limits the queue as well
