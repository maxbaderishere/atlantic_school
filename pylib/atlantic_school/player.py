"""Functions of the ``player`` group: they act on your own player.

Thin wrappers over ``execute("player", <name>, args)``; names do not shadow builtins.
Which player is yours the server knows from the IDE sign-in, so no function takes a nick.
"""

from atlantic_school._checks import choice, text, whole
from atlantic_school._client import execute
from atlantic_school.models import Pos, PosUnpacked

__all__: list[str] = [
    "add_xp", "clear_effects", "clear_inventory", "effect", "get_inventory", "get_player_pos", "get_xp", "give", "message", "reset_time", "reset_weather",
    "set_time", "set_weather", "teleport",
]

_MINECRAFT_PREFIX = "minecraft:"
"""Namespace of vanilla ids; ``get_inventory`` drops it, so its keys match what ``give`` takes."""

TICKS_PER_DAY = 24_000
"""Ticks in a Minecraft day: 20 minutes."""

TIMES_OF_DAY: dict[str, int] = {"day": 1000, "noon": 6000, "night": 13000, "midnight": 18000}
"""Names ``set_time`` takes, as in ``/time set``, and their ticks."""

WEATHERS: tuple[str, ...] = ("clear", "rain")
"""What ``set_weather`` takes: there is no thunderstorm for one player."""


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


def set_weather(weather: str) -> None:
    """Change the weather only you see; for the others the weather does not change.

    It stays until ``reset_weather()`` or until you rejoin the server.

    Args:
        weather: ``"clear"`` or ``"rain"``; where it is cold, rain is snow.
    """
    execute("player", "set_weather", {"weather": choice(weather, "weather", WEATHERS)})


def reset_weather() -> None:
    """Show you the world's weather again, after ``set_weather``."""
    execute("player", "set_weather", {})


def give(item: str, count: float = 1) -> None:
    """Put items into your inventory; what does not fit drops at your feet.

    Command blocks, portals, spawn eggs and the like cannot be given:
    ``ForbiddenItemError``.

    Args:
        item: Item id, e.g. ``"diamond"``, ``"bread"`` or a block such as ``"oak_log"``.
        count: How many, from 1 to 64; rounded down to a whole number.
    """
    execute("player", "give", {"item": text(item, "item"), "count": whole(count, "count")})


def clear_inventory(item: str | None = None) -> int:
    """Take items out of your inventory, armour included; everything, or only one kind of item.

    Args:
        item: Only this item, e.g. ``"dirt"``; everything when omitted.

    Returns:
        How many items were taken away.
    """
    args = {} if item is None else {"item": text(item, "item")}
    removed: int = execute("player", "clear_inventory", args)["removed"]
    return removed


def get_inventory() -> dict[str, int]:
    """Return what is in your inventory, armour included: how many of each item.

    Returns:
        A dict item id -> count, ids as ``give`` takes them, e.g.
        ``{"diamond": 3, "torch": 64}``; an item you do not have is not in it,
        so ``get_inventory().get("diamond", 0)`` is how many diamonds you have.
    """
    counts: dict[str, int] = {}
    for slot in execute("player", "get_inventory", {})["slots"]:
        item = slot["item"].removeprefix(_MINECRAFT_PREFIX)
        counts[item] = counts.get(item, 0) + slot["count"]
    return counts


def get_xp() -> int:
    """Return your experience level: the green number above the hotbar.

    Returns:
        The level, a whole number from 0.
    """
    level: int = execute("player", "get_xp", {})["level"]
    return level


def add_xp(levels: float) -> None:
    """Add experience levels to yourself, like ``/xp add``; a negative number takes them away.

    The level never goes below 0.

    Args:
        levels: How many levels, from -100 to 100; rounded down to a whole number.
    """
    execute("player", "add_xp", {"levels": whole(levels, "levels")})


def effect(effect: str, seconds: float, level: float = 1) -> None:
    """Put a potion effect on yourself, like ``/effect give``.

    The omens (``"bad_omen"``, ``"raid_omen"``, ``"trial_omen"``) cannot be put on:
    ``ForbiddenEffectError``.

    Args:
        effect: Effect id, e.g. ``"speed"``, ``"jump_boost"`` or ``"night_vision"``.
        seconds: How long, from 1 to 300 seconds; rounded down to a whole number.
        level: From 1 to 5; 1 is the effect as a potion gives it. Rounded down to a whole number.
    """
    execute("player", "effect", {
        "effect": text(effect, "effect"),
        "seconds": whole(seconds, "seconds"),
        "level": whole(level, "level"),
    })


def clear_effects(effect: str | None = None) -> int:
    """Take potion effects off yourself, like ``/effect clear``; all of them, or only one.

    Args:
        effect: Only this effect, e.g. ``"levitation"``; all when omitted.

    Returns:
        How many effects were taken off.
    """
    args = {} if effect is None else {"effect": text(effect, "effect")}
    removed: int = execute("player", "clear_effects", args)["removed"]
    return removed
