"""Arguments of the player commands."""

from app.schemas.args.base import BaseArg


class BasePlayerArg(BaseArg):
    """Base class for the arguments of player commands.

    Attributes:
        player: Exact name of an online player.
    """

    player: str


class PositionArgs(BasePlayerArg):
    """Arguments for reading a player's position (``player.position``)."""


class TeleportArgs(BasePlayerArg):
    """Arguments for teleporting a player (``player.teleport``).

    The player stays in the world they are in.

    Attributes:
        x: X coordinate to move to.
        y: Y coordinate to move to.
        z: Z coordinate to move to.
    """

    x: int
    y: int
    z: int
