"""Functions of the ``player`` group.

Thin wrappers over ``execute("player", <name>, args)``; names do not shadow builtins.

TODO (commands the API accepts):
    position -> get_player_pos -> Pos
    teleport -> teleport
    message  -> send_message
"""

import math

from mc._client import execute
from mc.models import Pos, PosUnpacked

__all__: list[str] = ["get_player_pos", "message", "teleport"]


def get_player_pos(player: str) -> PosUnpacked:
    """Return a player's position and the direction they are looking.

    Args:
        player: Nickname of an online player.

    Returns:
        A tuple ``(x, y, z, yaw, pitch)``, so it can be unpacked:
        ``x, y, z, yaw, pitch = get_player_pos("Steve")``.
    """
    data = execute("player", "position", {"player": player})
    return Pos(data["x"], data["y"], data["z"], data["yaw"], data["pitch"]).unpack()


def teleport(player: str, x: float, y: float, z: float) -> None:
    """Teleport a player to (x, y, z).

    Args:
        player: Nickname of an online player.
        x: X coordinate; rounded down to a whole block.
        y: Y coordinate; rounded down to a whole block.
        z: Z coordinate; rounded down to a whole block.
    """
    args: dict[str, int | str] = {
        "player": player,
        "x": math.floor(x),
        "y": math.floor(y),
        "z": math.floor(z),
    }
    execute("player", "teleport", args)


def message(player: str, text: object) -> None:
    """Send a chat message to a player.

    Args:
        player: Nickname of an online player.
        text: What to send; any value is turned into text with ``str()``.
    """
    execute("player", "message", {"player": player, "text": str(text)})
