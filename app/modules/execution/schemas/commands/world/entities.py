"""Commands of the ``world`` group for entities."""

from typing import Literal

from app.modules.execution.schemas.args.world import (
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
from app.modules.execution.schemas.commands.world.base import BaseWorldCommand


class SpawnEntity(BaseWorldCommand):
    """Spawn a mob in the centre of a block."""

    name: Literal["spawn_entity"]
    args: SpawnEntityArgs


class EntityPosition(BaseWorldCommand):
    """Read where one of the caller's entities is."""

    name: Literal["entity_position"]
    args: EntityPositionArgs


class EntityTeleport(BaseWorldCommand):
    """Move one of the caller's entities to the centre of a block."""

    name: Literal["entity_teleport"]
    args: EntityTeleportArgs


class EntitySetName(BaseWorldCommand):
    """Name one of the caller's entities, or remove its name."""

    name: Literal["entity_set_name"]
    args: EntitySetNameArgs


class EntityGlow(BaseWorldCommand):
    """Turn the glowing outline of one of the caller's entities on or off."""

    name: Literal["entity_glow"]
    args: EntityGlowArgs


class EntityFreeze(BaseWorldCommand):
    """Stop one of the caller's entities from moving, or let it move again."""

    name: Literal["entity_freeze"]
    args: EntityFreezeArgs


class EntityMoveTo(BaseWorldCommand):
    """Send one of the caller's entities walking to a block; answers at once, a refusal names why (too_far...)."""

    name: Literal["entity_move_to"]
    args: EntityMoveToArgs


class EntityNearby(BaseWorldCommand):
    """List the caller's own entities near a block."""

    name: Literal["entity_nearby"]
    args: EntityNearbyArgs


class EntityRemove(BaseWorldCommand):
    """Remove one of the caller's entities from the world."""

    name: Literal["entity_remove"]
    args: EntityRemoveArgs


class EntityStatus(BaseWorldCommand):
    """Tell how the walk of one of the caller's entities is going."""

    name: Literal["entity_status"]
    args: EntityStatusArgs


ENTITY_COMMANDS: tuple[type[BaseWorldCommand], ...] = (
    SpawnEntity,
    EntityPosition,
    EntityTeleport,
    EntitySetName,
    EntityGlow,
    EntityFreeze,
    EntityMoveTo,
    EntityStatus,
    EntityRemove,
    EntityNearby,
)
"""Entity commands: a new command of the area is added here."""
