"""Base class for command arguments."""

from pydantic import BaseModel, ConfigDict


class BaseArg(BaseModel):
    """Base class for the arguments of every command.

    Unknown arguments are refused: they would reach the plugin unchecked, and
    for player commands the API sets ``player`` itself.
    """

    model_config = ConfigDict(extra="forbid")
