"""Interfaces the services depend on."""

from typing import Any, Protocol

from app.schemas.commands.base import CommandResult


class McClient(Protocol):
    """Client that sends console commands to a Minecraft server."""

    async def send(self, raw: str) -> str:
        """Send a console command and return the server's text response.

        Args:
            raw: The console command, without the leading slash.

        Returns:
            The server's response.
        """
        ...


class CommandService(Protocol):
    """Service that carries out the commands of one group."""

    async def execute(self, cmd: Any) -> CommandResult:
        """Run a command.

        Args:
            cmd: A command of the group this service handles.

        Returns:
            The result of the command.
        """
        ...
