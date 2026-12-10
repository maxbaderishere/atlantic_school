"""Interface of the services that carry out a group of commands."""

from typing import Any, Protocol

from app.core.schemas import CommandResult
from app.modules.auth.tokens import User
from app.modules.plots.service import Plot


class CommandService(Protocol):
    """Service that carries out the commands of one group."""

    async def execute(self, cmd: Any, caller: User, plot: Plot) -> CommandResult:
        """Run a command.

        Args:
            cmd: A command of the group this service handles.
            caller: The user who sent the command.
            plot: The caller's plot.

        Returns:
            The result of the command.
        """
        ...
