"""Routing of commands to their services."""

from app.schemas.commands.base import BaseCommand, CommandResult
from app.services.protocols import CommandService


class CommandDispatcher:
    """Sends each command to the service registered for its ``type``."""

    def __init__(self, services: dict[str, CommandService]) -> None:
        """Store the services.

        Args:
            services: Service for each command type, keyed by ``type``.
        """
        self._services = services

    async def dispatch(self, cmd: BaseCommand) -> CommandResult:
        """Run the command with the service for its type.

        Args:
            cmd: The command to run.

        Returns:
            The service's result.

        Raises:
            KeyError: No service is registered for the command's type.
        """
        return await self._services[cmd.type].execute(cmd)
