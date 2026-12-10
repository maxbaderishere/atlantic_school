"""Routing of commands to their services."""

from app.core.schemas import CommandResult
from app.modules.auth.tokens import User
from app.modules.execution.protocols import CommandService
from app.modules.execution.schemas.commands.base import Command
from app.modules.plots.service import Plot


class CommandDispatcher:
    """Sends each command to the service registered for its ``type``."""

    def __init__(self, services: dict[str, CommandService]) -> None:
        """Store the services.

        Args:
            services: Service for each command type, keyed by ``type``.
        """
        self._services = services

    async def dispatch(self, cmd: Command, caller: User, plot: Plot) -> CommandResult:
        """Run the command with the service for its type.

        Args:
            cmd: The command to run.
            caller: The user who sent the command.
            plot: The caller's plot.

        Returns:
            The service's result.

        Raises:
            KeyError: No service is registered for the command's type.
        """
        return await self._services[cmd.type].execute(cmd, caller, plot)
