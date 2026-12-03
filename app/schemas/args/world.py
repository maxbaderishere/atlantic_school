
from typing import Literal

from app.schemas.args.base import BaseArg


class BaseWorldArg(BaseArg):
    pass


class PlaceArgs(BaseWorldArg):
    x: int
    y: int
    z: int
    block: str
    mode: Literal["replace", "destroy", "keep"] | None = None


class FillArgs(BaseWorldArg):
    x1: int
    y1: int
    z1: int
    x2: int
    y2: int
    z2: int
    block: str
    mode: Literal["replace", "destroy", "keep", "hollow", "outline"] | None = None
