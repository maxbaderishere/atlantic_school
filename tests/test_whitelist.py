from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.services.users import UserService
from app.services.whitelist import WhitelistSync
from src.exceptions import PluginConnectionError
from tests.conftest import FakePlugin


async def test_sends_all_active_nicks_sorted(
    sessions: async_sessionmaker[AsyncSession],
    session: AsyncSession,
    plugin: FakePlugin,
) -> None:
    await UserService(session).create_user("maks", "secret1", "Steve")
    await UserService(session).create_user("alex", "secret1", "Alex_2")

    await WhitelistSync(sessions, plugin).sync()

    assert plugin.calls == [("server.whitelist_sync", {"nicks": ["Alex_2", "Steve"]}, None)]


async def test_a_disabled_user_is_left_out(
    sessions: async_sessionmaker[AsyncSession],
    session: AsyncSession,
    plugin: FakePlugin,
) -> None:
    await UserService(session).create_user("maks", "secret1", "Steve")
    alex = await UserService(session).create_user("alex", "secret1", "Alex_2")
    alex.is_active = False
    await session.commit()

    await WhitelistSync(sessions, plugin).sync()

    assert plugin.calls == [("server.whitelist_sync", {"nicks": ["Steve"]}, None)]


async def test_a_plugin_failure_does_not_escape(
    sessions: async_sessionmaker[AsyncSession],
    plugin: FakePlugin,
) -> None:
    plugin.error = PluginConnectionError("down")

    await WhitelistSync(sessions, plugin).sync()
