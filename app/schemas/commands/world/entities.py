"""Commands of the ``world`` group for entities."""

from typing import Literal

from app.schemas.args.world import SpawnEntityArgs
from app.schemas.commands.world.base import BaseWorldCommand


class SpawnEntity(BaseWorldCommand):
    """Spawn a mob in the centre of a block."""

    name: Literal["spawn_entity"]
    args: SpawnEntityArgs


ENTITY_COMMANDS: tuple[type[BaseWorldCommand], ...] = (SpawnEntity,)
"""Entity commands: a new command of the area is added here."""
