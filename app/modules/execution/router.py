"""HTTP endpoint that runs game commands."""

from typing import Annotated

from fastapi import APIRouter, Body, Request

from app.core.exceptions import NoPlotError
from app.core.schemas import CommandResult
from app.modules.auth.dependencies import CurrentUserDep
from app.modules.execution.dependencies import DispatcherDep, QueueLimiterDep
from app.modules.execution.events import EventPoll
from app.modules.execution.schemas.commands import AnyCommand
from app.modules.execution.schemas.examples import load_command_examples
from app.modules.plots.dependencies import PlotLookupDep

commands_router = APIRouter(tags=["commands"], prefix="/api")


@commands_router.post("/execute")
async def execute(
    cmd: Annotated[AnyCommand, Body(openapi_examples=load_command_examples())],
    user: CurrentUserDep,
    dispatcher: DispatcherDep,
    queue: QueueLimiterDep,
    plots: PlotLookupDep,
) -> CommandResult:
    """Run a command on the Minecraft server for the signed-in user.

    Needs ``Authorization: Bearer <token>``. The command holds a place in the
    user's queue until it ends; with the queue full the answer is 429. A user
    without a plot gets 409 ``no_plot``: they get one when they first join the
    Minecraft server.

    Args:
        cmd: The command, selected by its ``type`` and ``name`` fields.
        user: The user named by the access token.
        dispatcher: Routes the command to the service for its ``type``.
        queue: Limits how many commands of the user run at once.
        plots: Finds the user's plot.

    Returns:
        The result of the command.
    """
    plot = await plots.plot_of(int(user.id))
    if plot is None:
        raise NoPlotError("You have no plot yet: join the Minecraft server to get one")
    async with queue.slot(user.id):
        return await dispatcher.dispatch(cmd, user, plot)


@commands_router.post("/events")
async def poll_events(body: EventPoll, user: CurrentUserDep, request: Request) -> CommandResult:
    """Read the signed-in player's recent actions since this program's last poll."""
    return CommandResult(ok=True, data=request.app.state.player_events.poll(user.nick, body.cursor))
