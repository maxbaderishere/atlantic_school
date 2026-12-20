"""Arguments of the entity commands."""

from pydantic import Field

from app.core.config import limits
from app.modules.execution.schemas.args.base import BaseArg
from app.modules.execution.schemas.args.text import visible_text
from app.modules.execution.schemas.args.world.base import BaseWorldArg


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


class EntityArg(BaseArg):
    """Base class for the arguments of the commands on an existing entity.

    There is no ``world``: the world is the one the entity is in.

    Attributes:
        uuid: UUID of the entity, as ``spawn_entity`` returned it. Only the
            entities the caller spawned can be used.
    """

    uuid: str = Field(
        pattern=r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    )


class EntityPositionArgs(EntityArg):
    """Arguments for reading where an entity is (``entity_position``)."""


class EntitySetNameArgs(EntityArg):
    """Arguments for naming an entity (``entity_set_name``).

    Attributes:
        name: Name shown above the entity, always visible. Plain text: the
            plugin removes formatting codes. No name if None.
    """

    name: visible_text(limits.max_entity_name_length) | None = None  # type: ignore[valid-type]


class EntityGlowArgs(EntityArg):
    """Arguments for lighting an entity up (``entity_glow``).

    Attributes:
        on: True turns the glowing outline on, False turns it off.
    """

    on: bool = True


class EntityFreezeArgs(EntityArg):
    """Arguments for freezing an entity (``entity_freeze``).

    Attributes:
        on: True stops the entity from moving, False lets it move again.
    """

    on: bool = True


class EntityMoveToArgs(EntityArg):
    """Arguments for sending an entity walking (``entity_move_to``).

    Attributes:
        x: X coordinate of the block to walk to.
        y: Y coordinate of the block to walk to.
        z: Z coordinate of the block to walk to.
    """

    x: int
    y: int
    z: int


class EntityNearbyArgs(BaseWorldArg):
    """Arguments for listing the caller's entities near a block (``entity_nearby``).

    Only the entities the caller spawned are listed, nearest first.

    Attributes:
        x: X coordinate of the centre block.
        y: Y coordinate of the centre block.
        z: Z coordinate of the centre block.
        radius: How far to look, in blocks, from 1 to ``MAX_ENTITY_RADIUS``.
    """

    x: int
    y: int
    z: int
    radius: int = Field(default=16, ge=1, le=limits.max_entity_radius)


class EntityRemoveArgs(EntityArg):
    """Arguments for removing an entity (``entity_remove``)."""


class EntityStatusArgs(EntityArg):
    """Arguments for asking how an entity's walk is going (``entity_status``)."""


class EntityTeleportArgs(EntityArg):
    """Arguments for moving an entity (``entity_teleport``).

    The entity lands in the centre of the block and keeps its look direction.

    Attributes:
        x: X coordinate of the block.
        y: Y coordinate of the block.
        z: Z coordinate of the block.
    """

    x: int
    y: int
    z: int
