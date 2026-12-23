"""Service for the world commands: a facade over the block, entity and effect services."""

from collections.abc import Mapping

from app.core.schemas import CommandResult
from app.infrastructure.protocols import Mc
from app.modules.auth.tokens import User
from app.modules.execution.protocols import CommandService
from app.modules.execution.schemas.commands.world import (
    BLOCK_COMMANDS,
    EFFECT_COMMANDS,
    ENTITY_COMMANDS,
    BaseWorldCommand,
)
from app.modules.execution.services.world.blocks import BlockService
from app.modules.execution.services.world.effects import EffectsService
from app.modules.execution.services.world.entities import EntityService
from app.modules.plots.service import Plot

__all__ = ["WorldService"]


class WorldService:
    """Sends every world command to the service of its area."""

    def __init__(self, plugin: Mc) -> None:
        """Create the three area services and the command routes.

        Args:
            plugin: Client that runs actions in the plugin.
        """
        blocks, entities, effects = BlockService(plugin), EntityService(plugin), EffectsService(plugin)
        self._routes: Mapping[type[BaseWorldCommand], CommandService] = (
            dict.fromkeys(BLOCK_COMMANDS, blocks)
            | dict.fromkeys(ENTITY_COMMANDS, entities)
            | dict.fromkeys(EFFECT_COMMANDS, effects)
        )

    async def execute(self, cmd: BaseWorldCommand, caller: User, plot: Plot) -> CommandResult:
        """Run a world command.

        Args:
            cmd: The world command to run.
            caller: The user who sent the command; the plugin queues it under their id.
            plot: The caller's plot.

        Returns:
            The result with the plugin's data, see the area services.

        Raises:
            PluginError: The plugin could not be reached or could not carry
                out the command.
        """
        return await self._routes[type(cmd)].execute(cmd, caller, plot)
