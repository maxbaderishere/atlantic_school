"""Errors the student sees."""

__all__ = ["MCError"]


class MCError(Exception):
    """The server refused a command, could not be reached, or an argument is wrong.

    Attributes:
        code: What went wrong, for a program or the IDE to tell apart: a code of the
            server (``"unknown_block"``, ``"out_of_world"``, ``"player_not_found"``, ...)
            or of this module (``"not_a_number"``, ``"not_a_text"``, ``"signed_out"``,
            ``"queue_full"``, ``"unavailable"``, ``"invalid_argument"``); None when unknown.
        field: The argument the error is about, such as ``"x"`` or ``"block"``; None when
            the error is not about one argument.
    """

    def __init__(self, message: str, code: str | None = None, field: str | None = None) -> None:
        super().__init__(message)
        self.code = code
        self.field = field
