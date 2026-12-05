"""Functions of the ``world`` group: blocks, entities, items, particles and sounds.

Thin wrappers over ``execute("world", <name>, args)``; names do not shadow builtins.
Coordinates are rounded down to whole blocks; an argument of the wrong type raises
``mc.errors.WrongTypeError`` with code ``"not_a_number"`` or ``"not_a_text"`` and the argument in ``field``.
"""

from typing import Literal

from atlantic_school._checks import number, text, whole
from atlantic_school._client import execute
from atlantic_school.models import Entity

__all__: list[str] = ["drop_item", "fill", "get_block", "place", "play_sound", "spawn_entity", "spawn_particle"]

_MINECRAFT_PREFIX = "minecraft:"
"""Namespace of vanilla ids; ``get_block`` drops it, so its result matches what ``place`` takes."""


PlaceMode = Literal["replace", "destroy", "keep"]
FillMode = Literal["replace", "destroy", "keep", "hollow", "outline"]


def place(x: float, y: float, z: float, block: str,
          mode: PlaceMode | None = None, world: str | None = None) -> None:
    """Place a block at (x, y, z).

    Args:
        x: X coordinate; rounded down to a whole block.
        y: Y coordinate; rounded down to a whole block.
        z: Z coordinate; rounded down to a whole block.
        block: Block id, e.g. ``"stone"`` or ``"minecraft:oak_planks"``.
        mode: How to treat the block already there: ``"replace"``,
            ``"destroy"`` (drop it as an item) or ``"keep"`` (only fill air).
            The server default is used when omitted.
        world: Name of the world; the default world when omitted.
    """
    args: dict[str, int | str] = {
        "x": whole(x, "x"),
        "y": whole(y, "y"),
        "z": whole(z, "z"),
        "block": text(block, "block"),
    }
    if mode is not None:
        args["mode"] = mode
    if world is not None:
        args["world"] = world
    execute("world", "place", args)


def fill(x1: float,
         y1: float,
         z1: float,
         x2: float,
         y2: float,
         z2: float,
         block: str,
         mode: FillMode | None = None,
         world: str | None = None) -> None:
    """Fill the box between two corners with a block.

    Both corners are included. Coordinates are rounded down to whole blocks.

    Args:
        x1: X coordinate of the first corner.
        y1: Y coordinate of the first corner.
        z1: Z coordinate of the first corner.
        x2: X coordinate of the opposite corner.
        y2: Y coordinate of the opposite corner.
        z2: Z coordinate of the opposite corner.
        block: Block id, e.g. ``"glass"``.
        mode: ``"replace"``, ``"destroy"``, ``"keep"``, ``"hollow"``
            (walls only, inside cleared) or ``"outline"`` (walls only,
            inside untouched). The server default is used when omitted.
        world: Name of the world; the default world when omitted.
    """
    args: dict[str, int | str] = {
        "x1": whole(x1, "x1"),
        "y1": whole(y1, "y1"),
        "z1": whole(z1, "z1"),
        "x2": whole(x2, "x2"),
        "y2": whole(y2, "y2"),
        "z2": whole(z2, "z2"),
        "block": text(block, "block"),
    }
    if mode is not None:
        args["mode"] = mode
    if world is not None:
        args["world"] = world
    execute("world", "fill", args)


def get_block(x: float, y: float, z: float, world: str | None = None) -> str:
    """Return the id of the block at (x, y, z).

    Args:
        x: X coordinate; rounded down to a whole block.
        y: Y coordinate; rounded down to a whole block.
        z: Z coordinate; rounded down to a whole block.
        world: Name of the world; the default world when omitted.

    Returns:
        The block id without the ``minecraft:`` namespace, e.g. ``"grass_block"``,
        so it can be compared with the ids ``place`` and ``fill`` take.
        Ids of other namespaces are returned whole.
    """
    args: dict[str, int | str] = {
        "x": whole(x, "x"),
        "y": whole(y, "y"),
        "z": whole(z, "z"),
    }
    if world is not None:
        args["world"] = world
    block: str = execute("world", "get_block", args)["block"]
    return block.removeprefix(_MINECRAFT_PREFIX)


def spawn_entity(x: float, y: float, z: float, entity: str,
                 name: str | None = None, world: str | None = None) -> Entity:
    """Spawn an entity at (x, y, z) and return it.

    Args:
        x: X coordinate; rounded down to a whole block.
        y: Y coordinate; rounded down to a whole block.
        z: Z coordinate; rounded down to a whole block.
        entity: Entity type, e.g. ``"pig"`` or ``"minecraft:zombie"``.
        name: Custom name shown above the entity; none when omitted.
        world: Name of the world; the default world when omitted.

    Returns:
        The spawned mob: a string with its UUID, also in ``.uuid``, to find this mob again later.
    """
    args: dict[str, int | str] = {
        "x": whole(x, "x"),
        "y": whole(y, "y"),
        "z": whole(z, "z"),
        "entity": text(entity, "entity"),
    }
    if name is not None:
        args["name"] = name
    if world is not None:
        args["world"] = world
    return Entity(execute("world", "spawn_entity", args)["uuid"])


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
