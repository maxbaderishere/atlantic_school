"""Blocks of the world: place them one by one or many at once, fill a box with them, read what block is where.

Thin wrappers over ``execute("world", <name>, args)``; names do not shadow builtins.
Coordinates are rounded down to whole blocks; an argument of the wrong type raises
``mc.errors.WrongTypeError`` with code ``"not_a_number"`` or ``"not_a_text"`` and the argument in ``field``.
"""

from collections.abc import Iterable, Sequence
from typing import Literal

from atlantic_school._checks import INVALID_ARGUMENT, text, whole
from atlantic_school._client import execute
from atlantic_school.errors import WrongTypeError, WrongValueError

__all__: list[str] = ["fill", "get_block", "place", "place_many"]

_MINECRAFT_PREFIX = "minecraft:"
"""Namespace of vanilla ids; ``get_block`` drops it, so its result matches what ``place`` takes."""


PlaceMode = Literal["replace", "destroy", "keep"]
FillMode = Literal["replace", "destroy", "keep", "hollow", "outline"]


def place(
    x: float, y: float, z: float, block: str, mode: PlaceMode | None = None, world: str | None = None
) -> None:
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


def place_many(
    blocks: Iterable[Sequence[float | str]], mode: PlaceMode | None = None, world: str | None = None
) -> None:
    """Place many blocks at once: one request instead of one per block, so it is much faster.

    The whole list is checked first: if one block is wrong, none is placed and the error
    names its number, as ``blocks[3]``.

    Args:
        blocks: A list of blocks, each ``[x, y, z, block]``,
            e.g. ``[[0, 0, 0, "stone"], [1, 0, 0, "glass"]]``. Coordinates are rounded down
            to whole blocks; blocks are placed in list order.
        mode: How to treat the blocks already there: ``"replace"``,
            ``"destroy"`` (drop them as items) or ``"keep"`` (only fill air).
            The server default is used when omitted.
        world: Name of the world; the default world when omitted.
    """
    if isinstance(blocks, (str, bytes)) or not isinstance(blocks, Iterable):
        raise WrongTypeError(
            f"blocks must be a list of [x, y, z, block], not {type(blocks).__name__}",
            code=INVALID_ARGUMENT,
            field="blocks",
        )
    entries = [_entry(entry, i) for i, entry in enumerate(blocks)]
    args: dict[str, object] = {"blocks": entries}
    if mode is not None:
        args["mode"] = mode
    if world is not None:
        args["world"] = world
    execute("world", "place_many", args)


def _entry(entry: object, index: int) -> list[int | str]:
    """Check one ``[x, y, z, block]`` of ``place_many``; errors name it as ``blocks[index]``."""
    name = f"blocks[{index}]"
    if isinstance(entry, (str, bytes)) or not isinstance(entry, Sequence):
        raise WrongTypeError(
            f"{name} must be [x, y, z, block], not {type(entry).__name__} {entry!r}",
            code=INVALID_ARGUMENT,
            field="blocks",
        )
    if len(entry) != 4:
        raise WrongValueError(
            f"{name} must be [x, y, z, block], not {len(entry)} values {list(entry)!r}",
            code=INVALID_ARGUMENT,
            field="blocks",
        )
    x, y, z, block = entry
    return [
        whole(x, f"{name} x", "blocks"),
        whole(y, f"{name} y", "blocks"),
        whole(z, f"{name} z", "blocks"),
        text(block, f"{name} block", "blocks"),
    ]


def fill(
    x1: float,
    y1: float,
    z1: float,
    x2: float,
    y2: float,
    z2: float,
    block: str,
    mode: FillMode | None = None,
    world: str | None = None,
) -> None:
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
