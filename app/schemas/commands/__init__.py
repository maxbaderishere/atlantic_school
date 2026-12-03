"""Command models and the unions the API accepts."""

from typing import Annotated, Union

from pydantic import Discriminator

from app.schemas.commands.player import Position, Teleport
from app.schemas.commands.world import Fill, Get, Place

WorldCommand = Annotated[Union[Place, Fill, Get], Discriminator("name")]  # noqa: UP007
"""Any world command, told apart by its ``name``."""

PlayerCommand = Annotated[Union[Position, Teleport], Discriminator("name")]  # noqa: UP007
"""Any player command, told apart by its ``name``."""

AnyCommand = Annotated[Union[WorldCommand, PlayerCommand], Discriminator("name")]  # noqa: UP007
"""Any command the API accepts."""
