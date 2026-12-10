"""Arguments of the effect commands: items, particles and sounds."""

from pydantic import Field

from app.core.config import limits
from app.modules.execution.schemas.args.world.base import BaseWorldArg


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
