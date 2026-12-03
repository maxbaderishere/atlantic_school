"""Service for the world commands."""

from app.schemas.commands import WorldCommand
from app.schemas.commands.base import CommandResult
from app.schemas.commands.world import Fill, Get, Place
from app.services.plugin_service import PluginService


class WorldService(PluginService):
    """Reads and changes blocks through the plugin."""

    async def execute(self, cmd: WorldCommand) -> CommandResult:
        """Run a world command.

        Args:
            cmd: The world command to run.

        Returns:
            The result with the plugin's data: ``changed`` for ``place``,
            ``changed`` and ``volume`` for ``fill``, the block for ``get_block``.

        Raises:
            PluginError: The plugin could not be reached or could not carry
                out the command.
        """
        match cmd:
            case Place() | Fill() | Get():
                return await self._run(cmd)
