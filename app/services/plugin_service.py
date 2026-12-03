"""Base class for services that run commands through the plugin."""

from app.schemas.commands.base import BaseCommand, CommandResult
from app.services.protocols import Mc


class PluginService:
    """Runs a command as the plugin action ``<type>.<name>``.

    The command's ``args`` are sent as they are, so the schema field names
    must match the plugin's action arguments. Subclasses decide which
    commands they accept.
    """

    def __init__(self, plugin: Mc) -> None:
        """Store the client used to reach the plugin.

        Args:
            plugin: Client that runs actions in the plugin.
        """
        self._plugin = plugin

    async def _run(self, cmd: BaseCommand) -> CommandResult:
        """Run the command in the plugin and wrap its data in a result.

        Args:
            cmd: A command with ``name`` and ``args``.

        Returns:
            A successful result with the plugin's data.

        Raises:
            PluginActionError: The plugin could not carry out the command.
            PluginConnectionError: The plugin could not be reached.
            PluginAuthError: The plugin rejected the API token.
        """
        name = getattr(cmd, "name")  # noqa: B009
        args = getattr(cmd, "args")  # noqa: B009
        # Unset optional arguments are left out, so the plugin applies its defaults
        data = await self._plugin.request(f"{cmd.type}.{name}", args.model_dump(exclude_none=True))
        return CommandResult(ok=True, data=data)
