"""Command models and the unions the API accepts."""

from typing import Annotated, Union

from pydantic import Discriminator

from app.modules.execution.schemas.commands.player import (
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
from app.modules.execution.schemas.commands.world import BLOCK_COMMANDS, EFFECT_COMMANDS, ENTITY_COMMANDS

WorldCommand = Annotated[Union[*BLOCK_COMMANDS, *ENTITY_COMMANDS, *EFFECT_COMMANDS], Discriminator("name")]
"""Any world command, told apart by its ``name``."""

PlayerCommand = Annotated[
    Position
    | Teleport
    | Message
    | SetTime
    | SetWeather
    | Give
    | ClearInventory
    | GetInventory
    | GetXp
    | AddXp
    | Effect
    | ClearEffects,
    Discriminator("name"),
]
"""Any player command, told apart by its ``name``."""

AnyCommand = Annotated[Union[WorldCommand, PlayerCommand], Discriminator("type")]  # noqa: UP007
"""Any command the API accepts: the group by ``type``, then the command by ``name``."""
