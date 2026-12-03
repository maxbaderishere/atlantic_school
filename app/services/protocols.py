from typing import Any, Protocol

from app.schemas.commands.base import CommandResult


class McClient(Protocol):
    async def send(self, raw: str) -> str:
        ...

class CommandService(Protocol):
    async def execute(self, cmd: Any) -> CommandResult: 
        ...

