"""Base class of the arguments of the world commands."""

from app.schemas.args.base import BaseArg


class BaseWorldArg(BaseArg):
    """Base class for the arguments of world commands.

    Attributes:
        world: World name, for example ``world_nether``; the main world if None.
    """

    world: str = "world"
