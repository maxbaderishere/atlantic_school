"""Read-only service checks for Atlantic School."""

import asyncio
from collections.abc import Awaitable, Callable

from redis.asyncio import Redis
from sqlalchemy import text

from app.core.config import DatabaseSettings, RedisSettings, Settings, from_env
from app.core.db.session import create_engine
from app.infrastructure.mc_client import McClient


async def database() -> None:
    """Check the configured database without creating any tables."""
    engine = create_engine(from_env(DatabaseSettings).database_url.get_secret_value())
    try:
        async with engine.connect() as connection:
            await connection.execute(text("SELECT 1"))
    finally:
        await engine.dispose()


async def redis() -> None:
    """Check that Redis answers a ping."""
    async with Redis.from_url(from_env(RedisSettings).redis_url) as client:
        await client.ping()


async def minecraft() -> None:
    """Authenticate to McIde without issuing a game command."""
    settings = from_env(Settings)
    client = McClient(settings.plugin_url, settings.plugin_token.get_secret_value(), settings.plugin_timeout)
    try:
        await client.connect()
    finally:
        await client.close()


async def _probe(name: str, action: Callable[[], Awaitable[None]]) -> bool:
    try:
        async with asyncio.timeout(10):
            await action()
    except Exception as error:
        # Driver messages can include credentials. Keep only the exception type.
        print(f"{name}: FAIL ({type(error).__name__})")
        return False
    print(f"{name}: OK")
    return True


async def check() -> int:
    """Report every service, even when one fails."""
    results = await asyncio.gather(
        _probe("Database", database), _probe("Redis", redis), _probe("Minecraft (McIde)", minecraft)
    )
    return 0 if all(results) else 1
