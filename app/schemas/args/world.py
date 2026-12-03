"""Arguments of the world commands.

They are sent to the plugin as they are, so field names must match the
plugin's action arguments (see plugin/README.md).
"""

from typing import Literal

from app.schemas.args.base import BaseArg


class BaseWorldArg(BaseArg):
    """Base class for the arguments of world commands.

    Attributes:
        world: World name, for example ``world_nether``; the main world if None.
    """

    world: str | None = None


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


class GetArgs(BaseWorldArg):
    """Arguments for reading the block at a position (``world.get_block``).

    Attributes:
        x: X coordinate of the block.
        y: Y coordinate of the block.
        z: Z coordinate of the block.
    """

    x: int
    y: int
    z: int
