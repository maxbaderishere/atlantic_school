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
    """Arguments for teleport player"""
    x: int
    y: int
    z: int
