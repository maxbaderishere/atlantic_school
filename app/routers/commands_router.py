"""HTTP endpoint that runs game commands."""

from fastapi import APIRouter

from app.dependencies import DispatcherDep
from app.schemas.commands import AnyCommand
from app.schemas.commands.base import CommandResult

commands_router = APIRouter(tags=["commands"], prefix="/api")


@commands_router.post("/execute")
async def execute(
    cmd: AnyCommand,
    dispatcher: DispatcherDep,
) -> CommandResult:
    """Run a command on the Minecraft server and return its result.

    Args:
        cmd: The command, selected by its ``name`` field.
        dispatcher: Routes the command to the service for its ``type``.

    Returns:
        The result of the command.
    """
    return await dispatcher.dispatch(cmd)
