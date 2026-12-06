"""Commands of the ``world`` group for entities."""

from typing import Literal

from app.schemas.args.world import EntityPositionArgs, EntityTeleportArgs, SpawnEntityArgs
from app.schemas.commands.world.base import BaseWorldCommand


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


ENTITY_COMMANDS: tuple[type[BaseWorldCommand], ...] = (SpawnEntity, EntityPosition, EntityTeleport)
"""Entity commands: a new command of the area is added here."""
