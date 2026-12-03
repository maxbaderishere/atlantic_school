from fastapi import APIRouter

from app.dependencies import DispatcherDep
from app.schemas.commands import AnyCommand
from app.schemas.commands.base import CommandResult

commands_router = APIRouter(tags=["commands"])

@commands_router.post("/execute")
async def execute(
    cmd: AnyCommand,
    dispatcher: DispatcherDep,
) -> CommandResult:
    return await dispatcher.dispatch(cmd)


