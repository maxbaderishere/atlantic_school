"""Command models and the unions the API accepts."""

from typing import Annotated, Union

from pydantic import Discriminator, Field

from app.schemas.commands.world import Fill, Place

WorldCommand = Annotated[Union[Place, Fill], Discriminator("name")]
"""Any world command, told apart by its ``name``."""

AnyCommand = Annotated[Union[WorldCommand], Discriminator("name")]
"""Any command the API accepts."""
