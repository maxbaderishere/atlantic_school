"""Commands of the ``world`` group for effects: items, particles and sounds."""

from typing import Literal

from app.modules.execution.schemas.args.world import DropItemArgs, PlaySoundArgs, SpawnParticleArgs
from app.modules.execution.schemas.commands.world.base import BaseWorldCommand


class DropItem(BaseWorldCommand):
    """Drop items in the centre of a block."""

    name: Literal["drop_item"]
    args: DropItemArgs


class SpawnParticle(BaseWorldCommand):
    """Show particles in the centre of a block."""

    name: Literal["spawn_particle"]
    args: SpawnParticleArgs


class PlaySound(BaseWorldCommand):
    """Play a sound in the centre of a block."""

    name: Literal["play_sound"]
    args: PlaySoundArgs


EFFECT_COMMANDS: tuple[type[BaseWorldCommand], ...] = (DropItem, SpawnParticle, PlaySound)
"""Effect commands: a new command of the area is added here."""
