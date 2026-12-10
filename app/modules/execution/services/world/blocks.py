"""Service for the block commands of the world group."""

from typing import Union

from app.core.schemas import CommandResult
from app.modules.auth.tokens import User
from app.modules.execution.schemas.commands.world import BLOCK_COMMANDS
from app.modules.execution.services.plugin_service import PluginService
from app.modules.plots.service import Plot

BlockCommand = Union[*BLOCK_COMMANDS]  # noqa: UP007
"""Any block command: ``place``, ``fill``, ``place_many`` or ``get_block``."""


class BlockService(PluginService):
    """Reads and changes blocks."""

    async def execute(self, cmd: BlockCommand, caller: User, plot: Plot) -> CommandResult:
        """Run a block command.

        Args:
            cmd: The block command to run.
            caller: The user who sent the command; the plugin queues it under their id.
            plot: The caller's plot.

        Returns:
            The result with the plugin's data: ``changed`` for ``place``,
            ``changed`` and ``volume`` for ``fill``, ``changed`` and ``count`` for
            ``place_many``, the block for ``get_block``.

        Raises:
            PluginError: The plugin could not be reached or could not carry
                out the command.
        """
        return await self._run(cmd, caller, plot)
