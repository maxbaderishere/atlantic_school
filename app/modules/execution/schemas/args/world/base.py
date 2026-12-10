"""Base class of the arguments of the world commands."""

from app.modules.execution.schemas.args.base import BaseArg


class BaseWorldArg(BaseArg):
    """Base class for the arguments of world commands.

    Attributes:
        world: World name, for example ``world_nether``; the world of the caller's
            workspace (their plot) if None.
    """

    world: str | None = None
