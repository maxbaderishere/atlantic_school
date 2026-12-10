"""Service for the entity commands of the world group."""

from typing import Union

from app.core.schemas import CommandResult
from app.modules.auth.tokens import User
from app.modules.execution.schemas.commands.world import ENTITY_COMMANDS
from app.modules.execution.services.plugin_service import PluginService
from app.modules.plots.service import Plot

EntityCommand = Union[*ENTITY_COMMANDS]  # noqa: UP007
"""Any entity command."""


class EntityService(PluginService):
    """Spawns mobs and manages them."""

    async def execute(self, cmd: EntityCommand, caller: User, plot: Plot) -> CommandResult:
        """Run an entity command.

        Args:
            cmd: The entity command to run.
            caller: The user who sent the command; the plugin queues it under their id.
            plot: The caller's plot.

        Returns:
            The result with the plugin's data: ``uuid`` and the exact position
            of the mob for ``spawn_entity``.

        Raises:
            PluginError: The plugin could not be reached or could not carry
                out the command.
        """
        return await self._run(cmd, caller, plot)
