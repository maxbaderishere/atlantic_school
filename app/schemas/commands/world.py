"""Commands of the ``world`` group: reading and changing blocks."""

from typing import Literal

from app.schemas.args.world import (
    DropItemArgs,
    FillArgs,
    GetBlockArgs,
    PlaceArgs,
    PlaySoundArgs,
    SpawnEntityArgs,
    SpawnParticleArgs,
)
from app.schemas.commands.base import BaseCommand


class BaseWorldCommand(BaseCommand):
    """Base class for commands of the ``world`` group; each command sets ``name`` and ``args``.

    Attributes:
        type: Always ``"world"``: the outer union picks the group by it.
    """

    type: Literal["world"]


class Place(BaseWorldCommand):
    """Place a single block."""

    name: Literal["place"]
    args: PlaceArgs


class Fill(BaseWorldCommand):
    """Fill a cuboid region with blocks."""

    name: Literal["fill"]
    args: FillArgs


class GetBlock(BaseWorldCommand):
    """Read the block at a position."""

    name: Literal["get_block"]
    args: GetBlockArgs


class SpawnEntity(BaseWorldCommand):
    """Spawn a mob in the centre of a block."""

    name: Literal["spawn_entity"]
    args: SpawnEntityArgs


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
