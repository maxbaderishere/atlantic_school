"""Arguments of the world commands.

They are sent to the plugin as they are, so field names must match the
plugin's action arguments (see plugin/README.md).
"""

from app.modules.execution.schemas.args.world.base import BaseWorldArg
from app.modules.execution.schemas.args.world.blocks import FillArgs, GetBlockArgs, PlaceArgs, PlaceManyArgs
from app.modules.execution.schemas.args.world.effects import (
    MAX_PARTICLE_SPREAD,
    DropItemArgs,
    PlaySoundArgs,
    SpawnParticleArgs,
)
from app.modules.execution.schemas.args.world.entities import (
    EntityArg,
    EntityFreezeArgs,
    EntityGlowArgs,
    EntityMoveToArgs,
    EntityNearbyArgs,
    EntityPositionArgs,
    EntityRemoveArgs,
    EntitySetNameArgs,
    EntityStatusArgs,
    EntityTeleportArgs,
    SpawnEntityArgs,
)

__all__ = [
    "MAX_PARTICLE_SPREAD",
    "BaseWorldArg",
    "DropItemArgs",
    "EntityArg",
    "EntityFreezeArgs",
    "EntityGlowArgs",
    "EntityMoveToArgs",
    "EntityNearbyArgs",
    "EntityPositionArgs",
    "EntityRemoveArgs",
    "EntitySetNameArgs",
    "EntityStatusArgs",
    "EntityTeleportArgs",
    "FillArgs",
    "GetBlockArgs",
    "PlaceArgs",
    "PlaceManyArgs",
    "PlaySoundArgs",
    "SpawnEntityArgs",
    "SpawnParticleArgs",
]
