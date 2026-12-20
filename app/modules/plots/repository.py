"""Plots table."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.plots.models import PlotModel


class PlotRepository:
    """Reads and adds plots."""

    def __init__(self, session: AsyncSession) -> None:
        """Store the session.

        Args:
            session: The request's database session.
        """
        self._session = session

    async def get_by_user(self, user_id: int) -> PlotModel | None:
        """Return the plot of this user, or None."""
        result = await self._session.execute(select(PlotModel).where(PlotModel.user_id == user_id))
        return result.scalar_one_or_none()

    async def taken(self, world: str) -> set[tuple[int, int]]:
        """Return the cells `(gx, gz)` already assigned in this world."""
        result = await self._session.execute(
            select(PlotModel.gx, PlotModel.gz).where(PlotModel.world == world)
        )
        return {(gx, gz) for gx, gz in result.all()}

    async def add(self, user_id: int, world: str, gx: int, gz: int) -> PlotModel:
        """Add a plot; it gets its id when the session flushes.

        Returns:
            The new plot.
        """
        plot = PlotModel(user_id=user_id, world=world, gx=gx, gz=gz)
        self._session.add(plot)
        await self._session.flush()
        return plot
