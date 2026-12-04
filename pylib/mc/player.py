"""Functions of the ``player`` group: they act on your own player.

Thin wrappers over ``execute("player", <name>, args)``; names do not shadow builtins.
Which player is yours the server knows from the IDE sign-in, so no function takes a nick.
"""

from mc._checks import whole
from mc._client import execute
from mc.models import Pos, PosUnpacked

__all__: list[str] = ["get_player_pos", "message", "teleport"]


def get_player_pos() -> PosUnpacked:
    """Return where your player is and the direction they are looking.

    Returns:
        A tuple ``(x, y, z, yaw, pitch)``, so it can be unpacked:
        ``x, y, z, yaw, pitch = get_player_pos()``.
    """
    data = execute("player", "position", {})
    return Pos(data["x"], data["y"], data["z"], data["yaw"], data["pitch"]).unpack()


def teleport(x: float, y: float, z: float) -> None:
    """Teleport your player to (x, y, z).

    Args:
        x: X coordinate; rounded down to a whole block.
        y: Y coordinate; rounded down to a whole block.
        z: Z coordinate; rounded down to a whole block.
    """
    args: dict[str, int] = {
        "x": whole(x, "x"),
        "y": whole(y, "y"),
        "z": whole(z, "z"),
    }
    execute("player", "teleport", args)


def message(text: object) -> None:
    """Send a chat message that only your player sees.

    Args:
        text: What to send; any value is turned into text with ``str()``.
    """
    execute("player", "message", {"text": str(text)})
