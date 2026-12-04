"""Functions of the ``player`` group: they act on your own player.

Thin wrappers over ``execute("player", <name>, args)``; names do not shadow builtins.
Which player is yours the server knows from the IDE sign-in, so no function takes a nick.
"""

from mc._checks import choice, whole
from mc._client import execute
from mc.models import Pos, PosUnpacked

__all__: list[str] = ["get_player_pos", "message", "reset_time", "set_time", "teleport"]

TICKS_PER_DAY = 24_000
"""Ticks in a Minecraft day: 20 minutes."""

TIMES_OF_DAY: dict[str, int] = {"day": 1000, "noon": 6000, "night": 13000, "midnight": 18000}
"""Names ``set_time`` takes, as in ``/time set``, and their ticks."""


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


def set_time(time: int | str) -> None:
    """Change the time of day only you see; for the others the time does not change.

    Your sky stops at this time until ``reset_time()`` or until you rejoin the server.

    Args:
        time: ``"day"``, ``"noon"``, ``"night"``, ``"midnight"``, or ticks: 0 is dawn,
            6000 noon, 18000 midnight. A day is 24000 ticks, so 30000 is 6000 again.
    """
    if isinstance(time, str):
        ticks = TIMES_OF_DAY[choice(time, "time", TIMES_OF_DAY)]
    else:
        ticks = whole(time, "time") % TICKS_PER_DAY
    execute("player", "set_time", {"time": ticks})


def reset_time() -> None:
    """Show you the world's time again, after ``set_time``."""
    execute("player", "set_time", {})
