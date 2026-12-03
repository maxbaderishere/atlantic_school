"""Service for the player commands."""

from app.schemas.commands import PlayerCommand
from app.schemas.commands.base import CommandResult
from app.schemas.commands.player import Position
from app.services.plugin_service import PluginService


class PlayerService(PluginService):
    """Reads information about online players through the plugin."""

    async def execute(self, cmd: PlayerCommand) -> CommandResult:
        """Run a player command.

        Args:
            cmd: The player command to run.

        Returns:
            The result with the plugin's data; for ``position`` the world,
            coordinates and view direction of the player.

        Raises:
            PluginError: The plugin could not be reached or could not carry
                out the command.
        """
        match cmd:
            case Position():
                return await self._run(cmd)
