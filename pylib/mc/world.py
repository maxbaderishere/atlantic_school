"""Functions of the ``world`` group: blocks and entities.

Thin wrappers over ``execute("world", <name>, args)``; names do not shadow builtins.
"""

import math
from typing import Literal

from mc._client import execute

__all__: list[str] = ["fill", "get_block", "place", "spawn_entity"]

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
        "x": math.floor(x),
        "y": math.floor(y),
        "z": math.floor(z),
        "block": block,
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
        "x1": math.floor(x1),
        "y1": math.floor(y1),
        "z1": math.floor(z1),
        "x2": math.floor(x2),
        "y2": math.floor(y2),
        "z2": math.floor(z2),
        "block": block,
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
        "x": math.floor(x),
        "y": math.floor(y),
        "z": math.floor(z),
    }
    if world is not None:
        args["world"] = world
    block: str = execute("world", "get_block", args)["block"]
    return block.removeprefix(_MINECRAFT_PREFIX)


def spawn_entity(x: float, y: float, z: float, entity: str,
                 name: str | None = None, world: str | None = None) -> None:
    """Spawn an entity at (x, y, z).

    Args:
        x: X coordinate; rounded down to a whole block.
        y: Y coordinate; rounded down to a whole block.
        z: Z coordinate; rounded down to a whole block.
        entity: Entity type, e.g. ``"pig"`` or ``"minecraft:zombie"``.
        name: Custom name shown above the entity; none when omitted.
        world: Name of the world; the default world when omitted.
    """
    args: dict[str, int | str] = {
        "x": math.floor(x),
        "y": math.floor(y),
        "z": math.floor(z),
        "entity": entity,
    }
    if name is not None:
        args["name"] = name
    if world is not None:
        args["world"] = world
    execute("world", "spawn_entity", args)
