"""Database engine and sessions."""

from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine


def create_engine(url: str) -> AsyncEngine:
    """Create the async engine.

    Args:
        url: SQLAlchemy URL, for example ``postgresql+asyncpg://user:pass@db/mcide``.

    Returns:
        The engine; it connects on first use.
    """
    return create_async_engine(url, pool_pre_ping=True)


def create_sessionmaker(engine: AsyncEngine) -> async_sessionmaker[AsyncSession]:
    """Create the session factory: one session per request.

    Args:
        engine: The engine sessions connect through.

    Returns:
        The factory; objects stay usable after commit.
    """
    return async_sessionmaker(engine, expire_on_commit=False)
