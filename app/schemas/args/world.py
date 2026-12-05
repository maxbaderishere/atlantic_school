"""Arguments of the world commands.

They are sent to the plugin as they are, so field names must match the
plugin's action arguments (see plugin/README.md).
"""

from typing import Literal

from pydantic import Field

from app.config import limits
from app.schemas.args.base import BaseArg
from app.schemas.args.text import visible_text


class BaseWorldArg(BaseArg):
    """Base class for the arguments of world commands.

    Attributes:
        world: World name, for example ``world_nether``; the main world if None.
    """

    world: str = "world"


class PlaceArgs(BaseWorldArg):
    """Arguments for placing a single block (``world.place``).

    Attributes:
        x: X coordinate of the block.
        y: Y coordinate of the block.
        z: Z coordinate of the block.
        block: Block id, optionally with states, for example ``minecraft:oak_log[axis=x]``.
        mode: How to treat the block already there; ``replace`` if None.
    """

    x: int
    y: int
    z: int
    block: str
    mode: Literal["replace", "destroy", "keep"] | None = None


class FillArgs(BaseWorldArg):
    """Arguments for filling a cuboid with blocks (``world.fill``).

    Attributes:
        x1: X coordinate of the first corner.
        y1: Y coordinate of the first corner.
        z1: Z coordinate of the first corner.
        x2: X coordinate of the opposite corner.
        y2: Y coordinate of the opposite corner.
        z2: Z coordinate of the opposite corner.
        block: Block id, optionally with states, for example ``minecraft:stone``.
        mode: How to fill the region; ``replace`` if None.
    """

    x1: int
    y1: int
    z1: int
    x2: int
    y2: int
    z2: int
    block: str
    mode: Literal["replace", "destroy", "keep", "hollow", "outline"] | None = None


class GetBlockArgs(BaseWorldArg):
    """Arguments for reading the block at a position (``world.get_block``).

    Attributes:
        x: X coordinate of the block.
        y: Y coordinate of the block.
        z: Z coordinate of the block.
    """

    x: int
    y: int
    z: int


class SpawnEntityArgs(BaseWorldArg):
    """Arguments for spawning a mob (``spawn_entity``), like ``/summon``.

    The mob appears in the centre of the block. Only living mobs are allowed;
    the plugin refuses the ones in ``FORBIDDEN_ENTITIES``.

    Attributes:
        x: X coordinate of the block.
        y: Y coordinate of the block.
        z: Z coordinate of the block.
        entity: Entity id, for example ``pig`` or ``minecraft:zombie``.
        name: Name shown above the mob, like a name tag; a named mob does
            not despawn. Plain text: the plugin removes formatting codes.
            No name if None.
    """

    x: int
    y: int
    z: int
    entity: str = Field(min_length=1)
    name: visible_text(limits.max_entity_name_length) | None = None  # type: ignore[valid-type]


class DropItemArgs(BaseWorldArg):
    """Arguments for dropping items in the centre of a block (``world.drop_item``).

    The items lie still, as if thrown there. The plugin refuses the items of
    ``FORBIDDEN_ITEMS`` and every spawn egg, like ``player.give``.

    Attributes:
        x: X coordinate of the block.
        y: Y coordinate of the block.
        z: Z coordinate of the block.
        item: Item id, for example ``diamond`` or ``minecraft:apple``.
        count: How many, from 1 to ``MAX_ITEM_COUNT``.
    """

    x: int
    y: int
    z: int
    item: str = Field(min_length=1)
    count: int = Field(default=1, ge=1, le=limits.max_item_count)


MAX_PARTICLE_SPREAD = 5.0
"""Largest ``spread`` of ``world.spawn_particle``, in blocks; the plugin checks the same."""


class SpawnParticleArgs(BaseWorldArg):
    """Arguments for showing particles in the centre of a block (``world.spawn_particle``).

    Every player nearby sees them. Only particles without data: ``dust``
    (a colour) or ``block`` (a block) are refused with ``unknown_particle``.

    Attributes:
        x: X coordinate of the block.
        y: Y coordinate of the block.
        z: Z coordinate of the block.
        particle: Particle id, for example ``heart`` or ``minecraft:flame``.
        count: How many, from 1 to ``MAX_PARTICLES``.
        spread: Over how many blocks they scatter along each axis, 0 to 5.
    """

    x: int
    y: int
    z: int
    particle: str = Field(min_length=1)
    count: int = Field(default=1, ge=1, le=limits.max_particles)
    spread: float = Field(default=0.5, ge=0, le=MAX_PARTICLE_SPREAD)


class PlaySoundArgs(BaseWorldArg):
    """Arguments for playing a sound in the centre of a block (``world.play_sound``).

    The players nearby hear it, like ``/playsound``: up to 16 blocks away at
    full volume.

    Attributes:
        x: X coordinate of the block.
        y: Y coordinate of the block.
        z: Z coordinate of the block.
        sound: Sound id, for example ``entity.cat.ambient``.
        volume: From 0 (silent) to 1 (full).
        pitch: From 0.5 (low) to 2 (high); 1 is the sound as it is.
    """

    x: int
    y: int
    z: int
    sound: str = Field(min_length=1)
    volume: float = Field(default=1.0, ge=0, le=1)
    pitch: float = Field(default=1.0, ge=0.5, le=2)
