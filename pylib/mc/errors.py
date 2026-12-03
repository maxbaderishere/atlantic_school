"""Errors the student sees."""

__all__ = ["MCError"]


class MCError(Exception):
    """The server refused a command or could not be reached."""
