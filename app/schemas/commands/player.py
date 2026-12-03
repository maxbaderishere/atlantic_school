"""Commands of the ``player`` group: information about online players."""

from typing import Literal

from app.schemas.args.player import PositionArgs, TeleportArgs
from app.schemas.commands.base import BaseCommand


class BasePlayerCommand(BaseCommand):
    """Base class for commands of the ``player`` group.

    Attributes:
        name: Command name within the group.
    """

    type: Literal["player"]
    name: str


class Position(BasePlayerCommand):
    """Read where a player stands and looks."""

    name: Literal["position"]
    args: PositionArgs


class Teleport(BasePlayerCommand):
    """Move a player to coordinates in the world they are in."""

    name: Literal["teleport"]
    args: TeleportArgs
