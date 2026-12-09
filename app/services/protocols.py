"""Interfaces the services depend on."""

from typing import Any, Protocol

from app.auth.tokens import User
from app.schemas.commands.base import CommandResult
from app.services.plots import Plot


class Mc(Protocol):
    """Client that runs actions through the Minecraft server plugin."""

    async def request(
        self,
        action: str,
        args: dict[str, Any] | None = None,
        owner: str | None = None,
        player: str | None = None,
        plot: dict[str, Any] | None = None,
        timeout: float | None = None,
    ) -> dict[str, Any]:
        """Run an action and return its data.

        Args:
            action: Action name, for example ``world.get_block``.
            args: Action arguments.
            owner: Public id of the user the action runs for; the plugin queues
                the action under it. None for actions of the API itself.
            player: Minecraft nick of that user, whose blocks the plugin
                marks; None for actions of the API itself.
            plot: Plot of that user as ``{"world", "gx", "gz"}``; the plugin
                limits the action to it. None for actions of the API itself.
            timeout: Seconds to wait for the answer; the client's own if None.

        Returns:
            The data the plugin sent back.
        """
        ...


class PlotLookup(Protocol):
    """Finds the plot of a user."""

    async def plot_of(self, user_id: int) -> Plot | None:
        """Return the plot of the user, None if they have none yet.

        Args:
            user_id: Id of the user in the ``users`` table.
        """
        ...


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
