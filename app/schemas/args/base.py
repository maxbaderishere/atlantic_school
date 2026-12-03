"""Base class for command arguments."""

from pydantic import BaseModel


class BaseArg(BaseModel):
    """Base class for the arguments of every command."""
