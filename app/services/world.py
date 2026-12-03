
from app.schemas.commands import WorldCommand
from app.schemas.commands.base import CommandResult
from app.schemas.commands.world import Fill, Place
from app.services.protocols import CommandService, McClient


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
        out = await self._mc.send(self._with_mode(command, args.mode))
        return CommandResult(ok=True, data={"output": out})

    async def _fill(self, cmd: Fill) -> CommandResult:
        args = cmd.args
        command = f"fill {args.x1} {args.y1} {args.z1} {args.x2} {args.y2} {args.z2} {args.block}"
        out = await self._mc.send(self._with_mode(command, args.mode))
        return CommandResult(ok=True, data={"output": out})
