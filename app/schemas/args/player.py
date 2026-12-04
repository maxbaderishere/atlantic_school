"""Arguments of the player commands.

Player commands always act on the caller's own player: the API adds the
``player`` argument from the access token, the client cannot send it.
"""

from app.config import limits
from app.schemas.args.base import BaseArg
from app.schemas.args.text import visible_text


class BasePlayerArg(BaseArg):
    """Base class for the arguments of player commands."""


class PositionArgs(BasePlayerArg):
    """Arguments for reading the caller's position (``player.position``): none."""


class TeleportArgs(BasePlayerArg):
    """Arguments for teleporting the caller (``player.teleport``).

    The player stays in the world they are in.

    Attributes:
        x: X coordinate to move to.
        y: Y coordinate to move to.
        z: Z coordinate to move to.
    """

    x: int
    y: int
    z: int


class MessageArgs(BasePlayerArg):
    """Arguments for sending a chat message to the caller (``player.message``).

    Only the caller sees the message; it is not broadcast to the server.

    Attributes:
        text: Plain text of the message, shown as is, without formatting codes.
    """

    text: visible_text(limits.max_message_length)  # type: ignore[valid-type]
