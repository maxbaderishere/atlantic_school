"""Service for the world commands."""

from app.auth.tokens import User
from app.schemas.commands import WorldCommand
from app.schemas.commands.base import CommandResult
from app.schemas.commands.world import DropItem, Fill, GetBlock, Place, PlaySound, SpawnEntity, SpawnParticle
from app.services.plugin_service import PluginService


class WorldService(PluginService):
    """Reads and changes blocks, spawns mobs, drops items, shows particles and plays sounds."""

    async def execute(self, cmd: WorldCommand, caller: User) -> CommandResult:
        """Run a world command.

        Args:
            cmd: The world command to run.
            caller: The user who sent the command; the plugin queues it under their id.

        Returns:
            The result with the plugin's data: ``changed`` for ``place``,
            ``changed`` and ``volume`` for ``fill``, the block for ``get_block``, ``uuid`` and
            the exact position of the mob for ``spawn_entity``, the block, item and
            count for ``drop_item`` and ``spawn_particle``, the block and sound
            for ``play_sound``.

        Raises:
            PluginError: The plugin could not be reached or could not carry
                out the command.
        """
        match cmd:
            case Place() | Fill() | GetBlock() | SpawnEntity() | DropItem() | SpawnParticle() | PlaySound():
                return await self._run(cmd, caller)
