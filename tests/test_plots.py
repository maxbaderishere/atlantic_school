"""Plot assignment: the spiral, the repository and PlotService."""

from itertools import islice

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.plots.models import PlotModel
from app.modules.plots.repository import PlotRepository
from app.modules.plots.service import PLOTS_WORLD, Plot, PlotService, spiral
from app.modules.users.repository import UserRepository
from app.modules.users.service import UserService


async def _count(session: AsyncSession) -> int:
    return (await session.execute(select(func.count()).select_from(PlotModel))).scalar_one()


def test_spiral_starts_next_to_the_spawn() -> None:
    assert list(islice(spiral(), 12)) == [
        (1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1),
        (0, -1), (1, -1), (2, -1), (2, 0), (2, 1), (2, 2),
    ]  # fmt: skip


def test_spiral_has_no_spawn_and_no_repeats() -> None:
    cells = list(islice(spiral(), 1000))
    assert (0, 0) not in cells
    assert len(set(cells)) == 1000


async def test_first_users_get_the_first_cells(session: AsyncSession) -> None:
    first = await UserService(session).create_user("maks", "secret1", "Steve")
    second = await UserService(session).create_user("ann", "secret1", "Alex")
    service = PlotService(session)
    assert await service.assign(first.id) == Plot("plots", 1, 0)
    assert await service.assign(second.id) == Plot("plots", 1, 1)


async def test_assign_again_gives_the_same_plot(session: AsyncSession) -> None:
    user = await UserService(session).create_user("maks", "secret1", "Steve")
    service = PlotService(session)
    first = await service.assign(user.id)
    assert await service.assign(user.id) == first
    assert await _count(session) == 1


async def test_assign_skips_a_taken_cell(session: AsyncSession) -> None:
    other = await UserService(session).create_user("ann", "secret1", "Alex")
    user = await UserService(session).create_user("maks", "secret1", "Steve")
    await PlotRepository(session).add(other.id, PLOTS_WORLD, 1, 0)
    assert await PlotService(session).assign(user.id) == Plot("plots", 1, 1)


async def test_plot_of_without_a_plot_is_none(session: AsyncSession) -> None:
    user = await UserService(session).create_user("maks", "secret1", "Steve")
    assert await PlotService(session).plot_of(user.id) is None


async def test_get_by_nick_ignores_the_case(session: AsyncSession) -> None:
    user = await UserService(session).create_user("maks", "secret1", "Steve")
    users = UserRepository(session)
    found = await users.get_by_nick("STEVE")
    assert found is not None
    assert found.id == user.id
    assert await users.get_by_nick("nobody") is None
