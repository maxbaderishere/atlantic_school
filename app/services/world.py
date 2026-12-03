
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
    def __init__(self, mc: McClient) -> None:
        self._mc = mc

    @staticmethod
    def _with_mode(command: str, mode: str | None) -> str:
        return command if mode is None else f"{command} {mode}"

    async def execute(self, cmd: WorldCommand) -> CommandResult:
        match cmd:
            case Place(): return await self._place(cmd)
            case Fill(): return await self._fill(cmd)

    async def _place(self, cmd: Place) -> CommandResult:
        args = cmd.args
        command = f"setblock {args.x} {args.y} {args.z} {args.block}"
        return await self._run(self._with_mode(command, args.mode), _SETBLOCK_OK)

    async def _fill(self, cmd: Fill) -> CommandResult:
        args = cmd.args
        command = f"fill {args.x1} {args.y1} {args.z1} {args.x2} {args.y2} {args.z2} {args.block}"
        return await self._run(self._with_mode(command, args.mode), _FILL_OK)

    async def _run(self, command: str, success_prefix: str) -> CommandResult:
        out = await self._mc.send(command)
        if not out.startswith(success_prefix):
            raise CommandRejectedError(out.splitlines()[0] if out else "Empty response from server", out)
        return CommandResult(ok=True, data={"output": out})
