"""Database engine and sessions."""

from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.db import models  # noqa: F401  registers the tables in Base.metadata
from app.core.db.base import Base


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


async def init_db(engine: AsyncEngine) -> None:
    """Create the tables of the models that the database does not have yet.

    Existing tables are left as they are: changes to existing tables still
    need an Alembic migration.

    Args:
        engine: The engine of the database to prepare.
    """
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
