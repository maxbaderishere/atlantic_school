"""Command models and the unions the API accepts."""

from typing import Annotated, Union

from pydantic import Discriminator

from app.schemas.commands.player import (
    AddXp,
    ClearEffects,
    ClearInventory,
    Effect,
    GetInventory,
    GetXp,
    Give,
    Message,
    Position,
    SetTime,
    SetWeather,
    Teleport,
)
from app.schemas.commands.world import DropItem, Fill, GetBlock, Place, PlaySound, SpawnEntity, SpawnParticle

WorldCommand = Annotated[Union[Place, Fill, GetBlock, SpawnEntity, DropItem, SpawnParticle, PlaySound], Discriminator("name")]  # noqa: UP007
"""Any world command, told apart by its ``name``."""

PlayerCommand = Annotated[Union[Position, Teleport, Message, SetTime, SetWeather, Give, ClearInventory, GetInventory, GetXp, AddXp, Effect, ClearEffects], Discriminator("name")]  # noqa: UP007
"""Any player command, told apart by its ``name``."""

AnyCommand = Annotated[Union[WorldCommand, PlayerCommand], Discriminator("type")]  # noqa: UP007
"""Any command the API accepts: the group by ``type``, then the command by ``name``."""
