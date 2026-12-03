"""Base command model, the shape every command has, and the command result."""

from typing import Protocol

from pydantic import BaseModel

from app.schemas.args.base import BaseArg


class BaseCommand(BaseModel):
    """Base class for every command.

    It declares no fields: each group sets ``type`` and each command ``name``
    as a ``Literal``, which the discriminated unions pick the model by. A ``str``
    field here could not be narrowed to a ``Literal`` in a subclass (a mutable
    field is invariant), so the common shape is described by ``Command`` instead.
    """


class Command(Protocol):
    """What the dispatcher and the services read from any command.

    Read-only properties, so a model whose field is a ``Literal`` or a
    subclass of ``BaseArg`` still matches.
    """

    @property
    def type(self) -> str:
        """Command group; picks the service that runs the command."""
        ...

    @property
    def name(self) -> str:
        """Command name within the group; with ``type`` it names the plugin action."""
        ...

    @property
    def args(self) -> BaseArg:
        """Arguments sent to the plugin."""
        ...


class CommandResult(BaseModel):
    """Result of a command, also used as the body of error responses.

    Attributes:
        ok: Whether the command succeeded.
        data: Extra data, such as the server output or validation errors.
        error: Error message when ``ok`` is false.
    """

    ok: bool
    data: dict | None = None
    error: str | None = None
