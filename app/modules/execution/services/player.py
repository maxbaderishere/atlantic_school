"""Service for the player commands."""

from app.core.schemas import CommandResult
from app.modules.auth.tokens import User
from app.modules.execution.schemas.commands import PlayerCommand
from app.modules.execution.schemas.commands.player import (
    AddXp,
    ClearEffects,
    ClearInventory,
    Effect,
    GetInventory,
    GetXp,
    Give,
    Message,
    Position,
    SetTime,
    SetWeather,
    Teleport,
)
from app.modules.execution.services.plugin_service import PluginService
from app.modules.plots.service import Plot


class PlayerService(PluginService):
    """Acts on the caller's own player through the plugin.

    The player is always the one named by the caller's access token: the
    service adds the ``player`` argument, the client cannot choose it.
    """

    async def execute(self, cmd: PlayerCommand, caller: User, plot: Plot) -> CommandResult:
        """Run a player command on the caller's player.

        Args:
            cmd: The player command to run.
            caller: The user who sent the command; their nick names the player.
            plot: The caller's plot.

        Returns:
            The result with the plugin's data; for ``position`` the world,
            coordinates and view direction of the player; for ``teleport``
            the player's new world and coordinates; for ``message`` the
            player the text was sent to; for ``set_time`` the player and
            their time, None when it is the world's again; the same with
            ``weather`` for ``set_weather``; for ``give`` the item, the count
            and how many of them dropped at the player's feet; for
            ``clear_inventory`` how many items were taken away; for
            ``get_inventory`` the filled slots with their item and count; for
            ``get_xp`` the level, the progress to the next and the points; for
            ``add_xp`` the new level; for ``effect`` the effect, seconds and
            level; for ``clear_effects`` how many effects were taken off.

        Raises:
            PluginError: The plugin could not be reached or could not carry
                out the command.
        """
        match cmd:
            case (
                Position()
                | Teleport()
                | Message()
                | SetTime()
                | SetWeather()
                | Give()
                | ClearInventory()
                | GetInventory()
                | GetXp()
                | AddXp()
                | Effect()
                | ClearEffects()
            ):
                return await self._run(cmd, caller, plot, player=caller.nick)
