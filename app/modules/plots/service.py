"""Plots of users: a cell of the plots world for each user, handed out along a spiral."""

from collections.abc import Iterator
from dataclasses import dataclass
from typing import Any, Protocol

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.plots.repository import PlotRepository

PLOTS_WORLD = "plots"
"""Name of the Core world with the plots (``PlotGrid.WORLD``)."""

_ATTEMPTS = 3


@dataclass(frozen=True, slots=True)
class Plot:
    """A plot cell.

    Attributes:
        world: Name of the world the plot is in.
        gx: Cell column in the plot grid.
        gz: Cell row in the plot grid.
    """

    world: str
    gx: int
    gz: int

    def as_args(self) -> dict[str, Any]:
        """Return the plot as the plugin gets it in a request."""
        return {"world": self.world, "gx": self.gx, "gz": self.gz}


def spiral() -> Iterator[tuple[int, int]]:
    """Yield the cells around the spawn cell, nearest first, forever.

    A square spiral from (0, 0) without (0, 0) itself: right 1, up (+gz) 1,
    left 2, down 2, right 3, up 3, and so on.
    """
    gx = gz = 0
    dx, dz = 1, 0
    length = 1
    while True:
        for _ in range(2):
            for _ in range(length):
                gx += dx
                gz += dz
                yield gx, gz
            dx, dz = -dz, dx
        length += 1


class PlotService:
    """Plots of users. Commits its own changes."""

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: The request's database session.
        """
        self._session = session
        self._plots = PlotRepository(session)

    async def plot_of(self, user_id: int) -> Plot | None:
        """Return the plot of the user, or None if they have none yet."""
        model = await self._plots.get_by_user(user_id)
        return None if model is None else Plot(model.world, model.gx, model.gz)

    async def assign(self, user_id: int) -> Plot:
        """Return the user's plot; give them the first free cell of the spiral if they have none.

        Two joins at the same moment may pick the same cell: the loser's insert
        breaks the uniqueness, and it tries the next free cell (up to 3 times).

        Raises:
            IntegrityError: The cell was taken by another request every time.
        """
        for attempt in range(_ATTEMPTS):
            existing = await self.plot_of(user_id)
            if existing is not None:
                return existing
            taken = await self._plots.taken(PLOTS_WORLD)
            gx, gz = next(cell for cell in spiral() if cell not in taken)
            try:
                async with self._session.begin_nested():
                    await self._plots.add(user_id, PLOTS_WORLD, gx, gz)
            except IntegrityError:
                if attempt == _ATTEMPTS - 1:
                    raise
                continue
            await self._session.commit()
            return Plot(PLOTS_WORLD, gx, gz)
        raise AssertionError("unreachable")


class PlotLookup(Protocol):
    """Finds the plot of a user."""

    async def plot_of(self, user_id: int) -> Plot | None:
        """Return the plot of the user, None if they have none yet.

        Args:
            user_id: Id of the user in the ``users`` table.
        """
        ...
