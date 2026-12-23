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


async def _probe(action: Callable[[], Awaitable[None]]) -> None:
    async with asyncio.timeout(10):
        await action()


async def check() -> int:
    """Report every service, even when one fails."""
    services = {"Database": database, "Redis": redis, "Minecraft (McIde)": minecraft}
    tasks: dict[asyncio.Future[None], str] = {
        asyncio.create_task(_probe(action)): name for name, action in services.items()
    }
    status = 0
    async for task in asyncio.as_completed(tasks):
        error = task.exception()
        if error is None:
            print(f"{tasks[task]}: OK")
        else:
            # Driver messages can include credentials. Keep only the exception type.
            print(f"{tasks[task]}: FAIL ({type(error).__name__})")
            status = 1
    return status
