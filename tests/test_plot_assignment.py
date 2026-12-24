"""PlotAssignment: a known player joins, gets a plot and the plugin is told."""

import asyncio

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.exceptions import PluginConnectionError
from app.modules.plots.assignment import PlotAssignment
from app.modules.plots.models import PlotModel
from app.modules.users.service import UserService
from tests.conftest import FakePlugin


async def _user(session: AsyncSession) -> str:
    user = await UserService(session).create_user("maks", "secret1", "Steve")
    await session.commit()
    return str(user.public_id)


async def _rows(session: AsyncSession) -> list[tuple[str, int, int]]:
    result = await session.execute(select(PlotModel.world, PlotModel.gx, PlotModel.gz))
    return [(world, gx, gz) for world, gx, gz in result.all()]


def _join(nick: str, uuid: str = "u-1") -> tuple[str, dict[str, str]]:
    return "player.join", {"uuid": uuid, "nick": nick}


async def test_join_assigns_a_plot_and_tells_the_plugin(
    sessions: async_sessionmaker[AsyncSession], session: AsyncSession, plugin: FakePlugin
) -> None:
    owner = await _user(session)
    await PlotAssignment(sessions, plugin).handle(*_join("Steve"))
    assert await _rows(session) == [("plots", 1, 0)]
    assert plugin.calls == [
        ("plot.assign", {"owner": owner, "uuid": "u-1", "world": "plots", "gx": 1, "gz": 0}, None)
    ]


async def test_second_join_gives_the_same_plot(
    sessions: async_sessionmaker[AsyncSession], session: AsyncSession, plugin: FakePlugin
) -> None:
    await _user(session)
    handler = PlotAssignment(sessions, plugin)
    await handler.handle(*_join("Steve"))
    await handler.handle(*_join("Steve"))
    assert len(plugin.calls) == 2
    assert plugin.calls[0] == plugin.calls[1]
    count = (await session.execute(select(func.count()).select_from(PlotModel))).scalar_one()
    assert count == 1


async def test_nick_in_another_case_is_the_same_user(
    sessions: async_sessionmaker[AsyncSession], session: AsyncSession, plugin: FakePlugin
) -> None:
    await _user(session)
    await PlotAssignment(sessions, plugin).handle(*_join("steve"))
    assert await _rows(session) == [("plots", 1, 0)]


async def test_unknown_nick_gets_nothing(
    sessions: async_sessionmaker[AsyncSession], session: AsyncSession, plugin: FakePlugin
) -> None:
    await _user(session)
    await PlotAssignment(sessions, plugin).handle(*_join("Alex"))
    assert await _rows(session) == []
    assert plugin.calls == []


async def test_other_events_are_ignored(
    sessions: async_sessionmaker[AsyncSession], session: AsyncSession, plugin: FakePlugin
) -> None:
    await _user(session)
    await PlotAssignment(sessions, plugin).handle("player.quit", {"uuid": "u-1", "nick": "Steve"})
    assert await _rows(session) == []
    assert plugin.calls == []


async def test_parallel_joins_all_get_plots(
    sessions: async_sessionmaker[AsyncSession], session: AsyncSession, plugin: FakePlugin
) -> None:
    for n in range(1, 6):
        await UserService(session).create_user(f"user{n}", "secret1", f"Pl{n}")
    await session.commit()
    handler = PlotAssignment(sessions, plugin)
    await asyncio.gather(*(handler.handle(*_join(f"Pl{n}", f"u-{n}")) for n in range(1, 6)))
    assert len(set(await _rows(session))) == 5
    assert len(plugin.calls) == 5
    assert len({call[1]["owner"] for call in plugin.calls}) == 5


async def test_plugin_failure_keeps_the_plot(
    sessions: async_sessionmaker[AsyncSession], session: AsyncSession, plugin: FakePlugin
) -> None:
    await _user(session)
    plugin.error = PluginConnectionError("down")
    await PlotAssignment(sessions, plugin).handle(*_join("Steve"))
    assert await _rows(session) == [("plots", 1, 0)]
