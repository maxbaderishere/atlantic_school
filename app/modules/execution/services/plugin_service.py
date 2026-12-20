"""Base class for services that run commands through the plugin."""

from typing import Any

from app.core.schemas import CommandResult
from app.infrastructure.protocols import Mc
from app.modules.auth.tokens import User
from app.modules.execution.schemas.commands.base import Command
from app.modules.plots.service import Plot


class PluginService:
    """Runs a command as the plugin action ``<type>.<name>``.

    The command's ``args`` are sent as they are, so the schema field names
    must match the plugin's action arguments. The action is queued in the
    plugin under the caller's id and names the caller's nick, so the plugin
    knows whose code placed a block. Subclasses decide which commands they
    accept.
    """

    def __init__(self, plugin: Mc) -> None:
        """Store the client used to reach the plugin.

        Args:
            plugin: Client that runs actions in the plugin.
        """
        self._plugin = plugin

    async def _run(self, cmd: Command, caller: User, plot: Plot, **extra: Any) -> CommandResult:
        """Run the command in the plugin and wrap its data in a result.

        Args:
            cmd: A command with ``name`` and ``args``.
            caller: The user who sent the command.
            plot: The caller's plot; sent with the request as the workspace.
            **extra: Arguments the API adds itself, such as ``player``;
                they win over the command's own.

        Returns:
            A successful result with the plugin's data.

        Raises:
            PluginActionError: The plugin could not carry out the command.
            PluginConnectionError: The plugin could not be reached.
            PluginAuthError: The plugin rejected the API token.
        """
        # Unset optional arguments are left out, so the plugin applies its defaults
        args = cmd.args.model_dump(exclude_none=True) | extra
        data = await self._plugin.request(
            f"{cmd.type}.{cmd.name}",
            args,
            owner=caller.public_id,
            player=caller.nick,
            plot=plot.as_args(),
        )
        return CommandResult(ok=True, data=data)
