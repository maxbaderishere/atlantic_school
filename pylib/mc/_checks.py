"""Checks of the student's arguments before a command is sent.

A wrong type fails here with an ``MCError`` that names the argument, instead of a
``TypeError`` deep inside the module or a validation error of the server. The IDE
uses ``code`` and ``field`` to point at the block or the argument that is wrong.
"""

import math

from mc.errors import MCError

__all__: list[str] = []

NOT_A_NUMBER = "not_a_number"
NOT_A_TEXT = "not_a_text"


def number(value: object, name: str) -> float:
    """Return the value if it is a finite number.

    Args:
        value: What the student passed.
        name: Name of the argument, for the message.

    Returns:
        The value; ``bool`` is not taken as a number.

    Raises:
        MCError: With code ``"not_a_number"`` and ``field`` set to ``name``.
    """
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise MCError(f"{name} must be a number, not {type(value).__name__} {value!r}",
                      code=NOT_A_NUMBER, field=name)
    if not math.isfinite(value):
        raise MCError(f"{name} must be a finite number, not {value!r}", code=NOT_A_NUMBER, field=name)
    return value


def whole(value: object, name: str) -> int:
    """Return a coordinate rounded down to a whole block.

    Args:
        value: What the student passed; fractions such as ``7 / 2`` are fine.
        name: Name of the argument, for the message.

    Returns:
        ``math.floor(value)``.

    Raises:
        MCError: The value is not a finite number (code ``"not_a_number"``).
    """
    return math.floor(number(value, name))


def text(value: object, name: str) -> str:
    """Return the value if it is a string, such as a block or entity id.

    Args:
        value: What the student passed.
        name: Name of the argument, for the message.

    Returns:
        The string.

    Raises:
        MCError: With code ``"not_a_text"`` and ``field`` set to ``name``.
    """
    if not isinstance(value, str):
        raise MCError(f"{name} must be a text, not {type(value).__name__} {value!r}",
                      code=NOT_A_TEXT, field=name)
    return value
