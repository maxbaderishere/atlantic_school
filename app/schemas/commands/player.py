"""Commands of the ``player`` group: information about online players."""

from typing import Literal

from app.schemas.args.player import MessageArgs, PositionArgs, TeleportArgs
from app.schemas.commands.base import BaseCommand


class BasePlayerCommand(BaseCommand):
    """Base class for commands of the ``player`` group; each command sets ``name`` and ``args``.

    Attributes:
        type: Always ``"player"``: the outer union picks the group by it.
    """

    type: Literal["player"]


class Position(BasePlayerCommand):
    """Read where a player stands and looks."""

    name: Literal["position"]
    args: PositionArgs


class Teleport(BasePlayerCommand):
    """Move a player to coordinates in the world they are in."""

    name: Literal["teleport"]
    args: TeleportArgs


class Message(BasePlayerCommand):
    """Send a chat message that only the given player sees."""

    name: Literal["message"]
    args: MessageArgs
