"""Arguments of the block commands: placing, filling and reading blocks."""

from typing import Literal

from pydantic import Field

from app.core.config import limits
from app.modules.execution.schemas.args.world.base import BaseWorldArg

BlockEntry = tuple[int, int, int, str]
"""One block of ``world.place_many``: ``[x, y, z, block]``."""


class PlaceArgs(BaseWorldArg):
    """Arguments for placing a single block (``world.place``).

    Attributes:
        x: X coordinate of the block.
        y: Y coordinate of the block.
        z: Z coordinate of the block.
        block: Block id, optionally with states, for example ``minecraft:oak_log[axis=x]``.
        mode: How to treat the block already there; ``replace`` if None.
    """

    x: int
    y: int
    z: int
    block: str
    mode: Literal["replace", "destroy", "keep"] | None = None


class FillArgs(BaseWorldArg):
    """Arguments for filling a cuboid with blocks (``world.fill``).

    Attributes:
        x1: X coordinate of the first corner.
        y1: Y coordinate of the first corner.
        z1: Z coordinate of the first corner.
        x2: X coordinate of the opposite corner.
        y2: Y coordinate of the opposite corner.
        z2: Z coordinate of the opposite corner.
        block: Block id, optionally with states, for example ``minecraft:stone``.
        mode: How to fill the region; ``replace`` if None.
    """

    x1: int
    y1: int
    z1: int
    x2: int
    y2: int
    z2: int
    block: str
    mode: Literal["replace", "destroy", "keep", "hollow", "outline"] | None = None


class PlaceManyArgs(BaseWorldArg):
    """Arguments for placing many blocks in one request (``world.place_many``).

    Attributes:
        blocks: The blocks as ``[x, y, z, block]``, set in list order; the plugin checks
            the whole list before it sets the first block.
        mode: How to treat the blocks already there; ``replace`` if None.
    """

    blocks: list[BlockEntry] = Field(max_length=limits.max_place_many_blocks)
    mode: Literal["replace", "destroy", "keep"] | None = None


class GetBlockArgs(BaseWorldArg):
    """Arguments for reading the block at a position (``world.get_block``).

    Attributes:
        x: X coordinate of the block.
        y: Y coordinate of the block.
        z: Z coordinate of the block.
    """

    x: int
    y: int
    z: int
