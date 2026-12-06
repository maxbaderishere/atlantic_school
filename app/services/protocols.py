"""Interfaces the services depend on."""

from typing import Any, Protocol

from app.auth.tokens import User
from app.schemas.commands.base import CommandResult


class Mc(Protocol):
    """Client that runs actions through the Minecraft server plugin."""

    async def request(
        self,
        action: str,
        args: dict[str, Any] | None = None,
        owner: str | None = None,
        player: str | None = None,
    ) -> dict[str, Any]:
        """Run an action and return its data.

        Args:
            action: Action name, for example ``world.get_block``.
            args: Action arguments.
            owner: Public id of the user the action runs for; the plugin queues
                the action under it. None for actions of the API itself.
            player: Minecraft nick of that user, whose blocks the plugin
                marks; None for actions of the API itself.

        Returns:
            The data the plugin sent back.
        """
        ...


class CommandService(Protocol):
    """Service that carries out the commands of one group."""

    async def execute(self, cmd: Any, caller: User) -> CommandResult:
        """Run a command.

        Args:
            cmd: A command of the group this service handles.
            caller: The user who sent the command.

        Returns:
            The result of the command.
        """
        ...
