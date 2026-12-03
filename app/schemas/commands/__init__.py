
from typing import Annotated, Union

from pydantic import Discriminator, Field

from app.schemas.commands.world import Fill, Place
WorldCommand = Annotated[Union[Place,Fill], Discriminator("name")]

AnyCommand = Annotated[Union[WorldCommand], Discriminator("name")]
