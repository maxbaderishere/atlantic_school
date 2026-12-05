"""Effects in the world: dropped items, particles and sounds that everyone nearby sees or hears.

Thin wrappers over ``execute("world", <name>, args)``; names do not shadow builtins.
Coordinates are rounded down to whole blocks; an argument of the wrong type raises
``mc.errors.WrongTypeError`` with code ``"not_a_number"`` or ``"not_a_text"`` and the argument in ``field``.
"""

from atlantic_school._checks import number, text, whole
from atlantic_school._client import execute

__all__: list[str] = ["drop_item", "play_sound", "spawn_particle"]


def drop_item(x: float, y: float, z: float, item: str, count: float = 1,
              world: str | None = None) -> None:
    """Drop items at (x, y, z): they lie in the middle of the block, anyone can pick them up.

    Command blocks, portals, spawn eggs and the like cannot be dropped: ``ForbiddenItemError``.

    Args:
        x: X coordinate; rounded down to a whole block.
        y: Y coordinate; rounded down to a whole block.
        z: Z coordinate; rounded down to a whole block.
        item: Item id, e.g. ``"apple"``, ``"diamond"`` or a block such as ``"torch"``.
        count: How many, from 1 to 64; rounded down to a whole number.
        world: Name of the world; the default world when omitted.
    """
    args: dict[str, int | str] = {
        "x": whole(x, "x"),
        "y": whole(y, "y"),
        "z": whole(z, "z"),
        "item": text(item, "item"),
        "count": whole(count, "count"),
    }
    if world is not None:
        args["world"] = world
    execute("world", "drop_item", args)


def spawn_particle(x: float, y: float, z: float, particle: str, count: float = 1,
                   spread: float = 0.5, world: str | None = None) -> None:
    """Show particles at (x, y, z), like ``/particle``; everyone nearby sees them.

    Args:
        x: X coordinate; rounded down to a whole block.
        y: Y coordinate; rounded down to a whole block.
        z: Z coordinate; rounded down to a whole block.
        particle: Particle id, e.g. ``"heart"``, ``"flame"`` or ``"note"``.
        count: How many, from 1 to 100; rounded down to a whole number.
        spread: Over how many blocks they scatter, from 0 to 5.
        world: Name of the world; the default world when omitted.
    """
    args: dict[str, int | float | str] = {
        "x": whole(x, "x"),
        "y": whole(y, "y"),
        "z": whole(z, "z"),
        "particle": text(particle, "particle"),
        "count": whole(count, "count"),
        "spread": number(spread, "spread"),
    }
    if world is not None:
        args["world"] = world
    execute("world", "spawn_particle", args)


def play_sound(x: float, y: float, z: float, sound: str, volume: float = 1, pitch: float = 1,
               world: str | None = None) -> None:
    """Play a sound at (x, y, z), like ``/playsound``; players up to 16 blocks away hear it.

    Args:
        x: X coordinate; rounded down to a whole block.
        y: Y coordinate; rounded down to a whole block.
        z: Z coordinate; rounded down to a whole block.
        sound: Sound id, e.g. ``"entity.cat.ambient"`` or ``"block.note_block.harp"``.
        volume: From 0 (silent) to 1 (full).
        pitch: From 0.5 (low) to 2 (high); 1 is the sound as it is.
        world: Name of the world; the default world when omitted.
    """
    args: dict[str, int | float | str] = {
        "x": whole(x, "x"),
        "y": whole(y, "y"),
        "z": whole(z, "z"),
        "sound": text(sound, "sound"),
        "volume": number(volume, "volume"),
        "pitch": number(pitch, "pitch"),
    }
    if world is not None:
        args["world"] = world
    execute("world", "play_sound", args)
