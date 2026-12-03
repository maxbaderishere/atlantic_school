
from app.schemas.commands.base import BaseCommand, CommandResult
from app.services.protocols import CommandService


class CommandDispatcher:
    def __init__(self, services: dict[str, CommandService]) -> None:
        self._services = services

    async def dispatch(self, cmd: BaseCommand) -> CommandResult:
        return await self._services[cmd.type].execute(cmd)
