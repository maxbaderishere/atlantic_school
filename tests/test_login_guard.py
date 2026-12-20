"""The lock on repeated failed sign-ins."""

import pytest
from fakeredis.aioredis import FakeRedis

from app.core.exceptions import LoginThrottledError
from app.modules.auth.login_guard import LoginGuard
from tests.test_queue_limiter import BrokenRedis


async def test_locks_after_the_limit_for_the_lock_time(redis: FakeRedis) -> None:
    guard = LoginGuard(redis, max_failures=2, lock_seconds=120)
    await guard.check("maks")
    await guard.failed("maks")
    await guard.failed("maks")

    with pytest.raises(LoginThrottledError) as locked:
        await guard.check("maks")

    assert 0 < locked.value.retry_after <= 120
    await guard.check("alex")  # other logins are not affected


async def test_the_lock_window_does_not_grow_with_more_failures(redis: FakeRedis) -> None:
    guard = LoginGuard(redis, max_failures=5, lock_seconds=120)
    await guard.failed("maks")
    await redis.expire("mcide:login-failures:maks", 10)

    await guard.failed("maks")

    assert await redis.ttl("mcide:login-failures:maks") <= 10


async def test_success_clears_the_failures(redis: FakeRedis) -> None:
    guard = LoginGuard(redis, max_failures=1, lock_seconds=120)
    await guard.failed("maks")
    await guard.succeeded("maks")

    await guard.check("maks")


class BrokenRedisCalls(BrokenRedis):
    async def get(self, key: str) -> None:
        from redis.exceptions import ConnectionError as RedisConnectionError

        raise RedisConnectionError("Redis is down")

    async def delete(self, key: str) -> None:
        await self.get(key)


async def test_does_not_block_sign_in_when_redis_is_down() -> None:
    guard = LoginGuard(BrokenRedisCalls(), max_failures=1, lock_seconds=120)  # type: ignore[arg-type]

    await guard.failed("maks")
    await guard.check("maks")
    await guard.succeeded("maks")
