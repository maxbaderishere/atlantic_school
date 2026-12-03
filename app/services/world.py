"""Service for the world commands."""

from app.schemas.commands import WorldCommand
from app.schemas.commands.base import CommandResult
from app.schemas.commands.world import Fill, Place
from app.services.protocols import CommandService, McClient
from src.exceptions import CommandRejectedError

# RCON returns no status code, only text. A command succeeded only if the
# server answered with its success message; anything else is an error.
_SETBLOCK_OK = "Changed the block"
_FILL_OK = "Successfully filled"


class WorldService(CommandService):
    """Turns world commands into Minecraft console commands and runs them."""

    def __init__(self, mc: McClient) -> None:
        """Store the client used to reach the server.

        Args:
            mc: Client that sends console commands to the server.
        """
        self._mc = mc

    @staticmethod
    def _with_mode(command: str, mode: str | None) -> str:
        """Append the mode to the command, if one is given.

        Args:
            command: The console command without a mode.
            mode: The mode, or None to use the server default.

        Returns:
            The console command.
        """
        return command if mode is None else f"{command} {mode}"

    async def execute(self, cmd: WorldCommand) -> CommandResult:
        """Run a world command.

        Args:
            cmd: The world command to run.

        Returns:
            The result, with the server output in ``data["output"]``.

        Raises:
            CommandRejectedError: The server did not carry out the command.
            RconError: The server could not be reached.
        """
        match cmd:
            case Place(): return await self._place(cmd)
            case Fill(): return await self._fill(cmd)

    async def _place(self, cmd: Place) -> CommandResult:
        """Place a block with ``setblock``."""
        args = cmd.args
        command = f"setblock {args.x} {args.y} {args.z} {args.block}"
        return await self._run(self._with_mode(command, args.mode), _SETBLOCK_OK)

    async def _fill(self, cmd: Fill) -> CommandResult:
        """Fill a region with ``fill``."""
        args = cmd.args
        command = f"fill {args.x1} {args.y1} {args.z1} {args.x2} {args.y2} {args.z2} {args.block}"
        return await self._run(self._with_mode(command, args.mode), _FILL_OK)

    async def _run(self, command: str, success_prefix: str) -> CommandResult:
        """Send a console command and check that it succeeded.

        Args:
            command: The console command.
            success_prefix: Start of the server's success message.

        Returns:
            A successful result with the server output.

        Raises:
            CommandRejectedError: The output does not start with
                ``success_prefix``.
        """
        out = await self._mc.send(command)
        if not out.startswith(success_prefix):
            raise CommandRejectedError(out.splitlines()[0] if out else "Empty response from server", out)
        return CommandResult(ok=True, data={"output": out})
