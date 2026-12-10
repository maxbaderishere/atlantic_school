"""Response body shared by every module: command results and errors."""

from pydantic import BaseModel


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
