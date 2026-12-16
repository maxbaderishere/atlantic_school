"""HTTP endpoints about the student's own plot."""

from fastapi import APIRouter

from app.core.exceptions import NoPlotError
from app.core.schemas import CommandResult
from app.modules.auth.dependencies import CurrentUserDep
from app.modules.plots.dependencies import PlotLookupDep, PlotResetDep

plot_router = APIRouter(tags=["plot"], prefix="/api/plot")


@plot_router.post("/reset")
async def reset_plot(user: CurrentUserDep, plots: PlotLookupDep, reset: PlotResetDep) -> CommandResult:
    """Put the signed-in user's plot back the way it was given out.

    Everything on the plot is replaced by the default plot, from the bottom of
    the world to the sky; the commands the user's code sent before are
    cancelled. The answer comes once the plot is clear, in a few seconds.
    Needs ``Authorization: Bearer <token>``. A user without a plot gets 409
    ``no_plot``; one who is not in the game gets 404 ``player_not_found`` and
    the plot stays as it is; a second reset within the cooldown gets 429
    ``too_many_requests`` with ``Retry-After``.

    Args:
        user: The user named by the access token.
        plots: Finds the user's plot.
        reset: Asks the plugin to reset the plot.

    Returns:
        An empty successful result.
    """
    plot = await plots.plot_of(int(user.id))
    if plot is None:
        raise NoPlotError("You have no plot yet: join the Minecraft server to get one")
    await reset.reset(user, plot)
    return CommandResult(ok=True, data={})
