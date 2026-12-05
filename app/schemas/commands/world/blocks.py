"""Commands of the ``world`` group for blocks: placing, filling and reading."""

from typing import Literal

from app.schemas.args.world import FillArgs, GetBlockArgs, PlaceArgs
from app.schemas.commands.world.base import BaseWorldCommand


class Place(BaseWorldCommand):
    """Place a single block."""

    name: Literal["place"]
    args: PlaceArgs


class Fill(BaseWorldCommand):
    """Fill a cuboid region with blocks."""

    name: Literal["fill"]
    args: FillArgs


class GetBlock(BaseWorldCommand):
    """Read the block at a position."""

    name: Literal["get_block"]
    args: GetBlockArgs


BLOCK_COMMANDS: tuple[type[BaseWorldCommand], ...] = (Place, Fill, GetBlock)
"""Block commands: a new command of the area is added here."""
