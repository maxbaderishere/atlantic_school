"""Base command model and the command result."""

from pydantic import BaseModel


class BaseCommand(BaseModel):
    """Base class for every command.

    Attributes:
        type: Command group; picks the service that runs the command.
    """

    type: str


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
