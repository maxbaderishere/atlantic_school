"""Service for the world commands: a facade over the block, entity and effect services."""

from app.auth.tokens import User
from app.schemas.commands import WorldCommand
from app.schemas.commands.base import CommandResult
from app.schemas.commands.world import BLOCK_COMMANDS, EFFECT_COMMANDS, ENTITY_COMMANDS
from app.services.plots import Plot
from app.services.protocols import CommandService, Mc
from app.services.world.blocks import BlockService
from app.services.world.effects import EffectsService
from app.services.world.entities import EntityService

__all__ = ["WorldService"]


class WorldService:
    """Sends every world command to the service of its area."""

    def __init__(self, plugin: Mc) -> None:
        """Create the three area services and the command routes.

        Args:
            plugin: Client that runs actions in the plugin.
        """
        blocks, entities, effects = BlockService(plugin), EntityService(plugin), EffectsService(plugin)
        self._routes: dict[type, CommandService] = (
            dict.fromkeys(BLOCK_COMMANDS, blocks) | dict.fromkeys(ENTITY_COMMANDS, entities) | dict.fromkeys(EFFECT_COMMANDS, effects)
        )

    async def execute(self, cmd: WorldCommand, caller: User, plot: Plot) -> CommandResult:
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
