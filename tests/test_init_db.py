"""init_db creates the tables of the models and can run again."""

from sqlalchemy import inspect
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import StaticPool

from app.core.db.session import init_db


async def test_init_db_creates_the_tables_and_is_repeatable() -> None:
    engine = create_async_engine("sqlite+aiosqlite://", poolclass=StaticPool)
    try:
        await init_db(engine)
        await init_db(engine)
        async with engine.connect() as connection:
            tables = await connection.run_sync(lambda sync: set(inspect(sync).get_table_names()))
        assert tables == {
            "users",
            "refresh_tokens",
            "projects",
            "plots",
            "invites",
            "groups",
            "group_members",
            "lessons",
            "lesson_participants",
            "lesson_ledger",
            "lesson_progress",
            "lesson_packages",
            "payments",
            "gallery_entries",
        }
    finally:
        await engine.dispose()
