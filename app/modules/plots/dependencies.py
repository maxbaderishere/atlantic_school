"""FastAPI dependencies of the plots module."""

from typing import Annotated

from fastapi import Depends, Request

from app.core.dependencies import DbDep
from app.modules.plots.reset import PlotReset
from app.modules.plots.service import PlotLookup, PlotService


def get_plot_lookup(session: DbDep) -> PlotLookup:
    """Return the lookup of users' plots for the request's session."""
    return PlotService(session)


PlotLookupDep = Annotated[PlotLookup, Depends(get_plot_lookup)]


def get_plot_reset(request: Request) -> PlotReset:
    """Return the plot reset created at application startup."""
    return request.app.state.plot_reset


PlotResetDep = Annotated[PlotReset, Depends(get_plot_reset)]
