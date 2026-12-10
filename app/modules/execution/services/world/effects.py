"""Service for the effect commands of the world group."""

from typing import Union

from app.core.schemas import CommandResult
from app.modules.auth.tokens import User
from app.modules.execution.schemas.commands.world import EFFECT_COMMANDS
from app.modules.execution.services.plugin_service import PluginService
from app.modules.plots.service import Plot

EffectCommand = Union[*EFFECT_COMMANDS]  # noqa: UP007
"""Any effect command: ``drop_item``, ``spawn_particle`` or ``play_sound``."""


class EffectsService(PluginService):
    """Drops items, shows particles and plays sounds."""

    async def execute(self, cmd: EffectCommand, caller: User, plot: Plot) -> CommandResult:
        """Run an effect command.

        Args:
            cmd: The effect command to run.
            caller: The user who sent the command; the plugin queues it under their id.
            plot: The caller's plot.

        Returns:
            The result with the plugin's data: the block, item and count for
            ``drop_item`` and ``spawn_particle``, the block and sound for ``play_sound``.

        Raises:
            PluginError: The plugin could not be reached or could not carry
                out the command.
        """
        return await self._run(cmd, caller, plot)
