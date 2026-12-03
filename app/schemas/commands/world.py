
from typing import Annotated, Literal

from pydantic import Field

from app.schemas.args.world import FillArgs, PlaceArgs
from app.schemas.commands.base import BaseCommand


class BaseWorldCommand(BaseCommand):
    type: Literal["world"]
    name: str


class Place(BaseWorldCommand):
    name: Literal["place"]
    args: PlaceArgs

class Fill(BaseWorldCommand):
    name: Literal["fill"]
    args: FillArgs


