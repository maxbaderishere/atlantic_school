"""Base class of the commands of the ``world`` group."""

from typing import Literal

from app.modules.execution.schemas.commands.base import BaseCommand


class BaseWorldCommand(BaseCommand):
    """Base class for commands of the ``world`` group; each command sets ``name`` and ``args``.

    Attributes:
        type: Always ``"world"``: the outer union picks the group by it.
    """

    type: Literal["world"]
