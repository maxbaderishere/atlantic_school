"""Commands of the ``world`` group: reading and changing blocks."""

from typing import Literal

from app.schemas.args.world import FillArgs, GetArgs, PlaceArgs
from app.schemas.commands.base import BaseCommand


class BaseWorldCommand(BaseCommand):
    """Base class for commands of the ``world`` group.

    Attributes:
        name: Command name within the group.
    """

    type: Literal["world"]
    name: str


class Place(BaseWorldCommand):
    """Place a single block."""

    name: Literal["place"]
    args: PlaceArgs


class Fill(BaseWorldCommand):
    """Fill a cuboid region with blocks."""

    name: Literal["fill"]
    args: FillArgs


class Get(BaseWorldCommand):
    """Read the block at a position."""

    name: Literal["get_block"]
    args: GetArgs
