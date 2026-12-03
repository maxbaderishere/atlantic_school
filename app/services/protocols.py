"""Interfaces the services depend on."""

from typing import Any, Protocol

from app.schemas.commands.base import CommandResult


class Rcon(Protocol):
    """Client that sends console commands to a Minecraft server."""

    async def send(self, raw: str) -> str:
        """Send a console command and return the server's text response.

        Args:
            raw: The console command, without the leading slash.

        Returns:
            The server's response.
        """
        ...


class PluginClient(Protocol):
    """Client that runs actions through the Minecraft server plugin."""

    async def request(self, action: str, args: dict[str, Any] | None = None) -> dict[str, Any]:
        """Run an action and return its data.

        Args:
            action: Action name, for example ``world.get_block``.
            args: Action arguments.

        Returns:
            The data the plugin sent back.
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
