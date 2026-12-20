"""Checks of the student's arguments before a command is sent.

A wrong type fails here with a ``WrongTypeError`` that names the argument, instead of a
``TypeError`` deep inside the module or a validation error of the server. The IDE
uses ``code`` and ``field`` to point at the block or the argument that is wrong.
"""

import math
from collections.abc import Iterable

from atlantic_school.errors import WrongTypeError, WrongValueError

__all__: list[str] = []

NOT_A_NUMBER = "not_a_number"
NOT_A_TEXT = "not_a_text"
INVALID_ARGUMENT = "invalid_argument"


def number(value: object, name: str, field: str | None = None) -> float:
    """Return the value if it is a finite number.

    Args:
        value: What the student passed.
        name: Name of the argument, for the message.
        field: The argument for ``field`` when it is not ``name``, as ``"blocks"``
            for ``"blocks[3] x"``.

    Returns:
        The value; ``bool`` is not taken as a number.

    Raises:
        WrongTypeError: Not a number, with code ``"not_a_number"`` and ``field`` set to ``name``.
        WrongValueError: Infinity or NaN, with the same code and field.
    """
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise WrongTypeError(
            f"{name} must be a number, not {type(value).__name__} {value!r}",
            code=NOT_A_NUMBER,
            field=field or name,
        )
    if not math.isfinite(value):
        raise WrongValueError(
            f"{name} must be a finite number, not {value!r}", code=NOT_A_NUMBER, field=field or name
        )
    return value


def whole(value: object, name: str, field: str | None = None) -> int:
    """Return a coordinate rounded down to a whole block.

    Args:
        value: What the student passed; fractions such as ``7 / 2`` are fine.
        name: Name of the argument, for the message.
        field: The argument for ``field`` when it is not ``name``.

    Returns:
        ``math.floor(value)``.

    Raises:
        WrongTypeError | WrongValueError: The value is not a finite number (code ``"not_a_number"``).
    """
    return math.floor(number(value, name, field))


def text(value: object, name: str, field: str | None = None) -> str:
    """Return the value if it is a string, such as a block or entity id.

    Args:
        value: What the student passed.
        name: Name of the argument, for the message.
        field: The argument for ``field`` when it is not ``name``.

    Returns:
        The string.

    Raises:
        WrongTypeError: With code ``"not_a_text"`` and ``field`` set to ``name``.
    """
    if not isinstance(value, str):
        raise WrongTypeError(
            f"{name} must be a text, not {type(value).__name__} {value!r}",
            code=NOT_A_TEXT,
            field=field or name,
        )
    return value


def flag(value: object, name: str) -> bool:
    """Return the value if it is ``True`` or ``False``, such as ``on`` of ``glow``.

    Args:
        value: What the student passed.
        name: Name of the argument, for the message.

    Returns:
        The boolean.

    Raises:
        WrongTypeError: Not a ``bool`` (code ``"invalid_argument"``, ``field`` set to ``name``).
    """
    if not isinstance(value, bool):
        raise WrongTypeError(
            f"{name} must be True or False, not {type(value).__name__} {value!r}",
            code=INVALID_ARGUMENT,
            field=name,
        )
    return value


def choice(value: object, name: str, allowed: Iterable[str]) -> str:
    """Return the value if it is one of the allowed texts, such as ``"rain"`` for the weather.

    Args:
        value: What the student passed.
        name: Name of the argument, for the message.
        allowed: The texts the argument may be.

    Returns:
        The string.

    Raises:
        WrongTypeError: Not a string (code ``"not_a_text"``).
        WrongValueError: Not one of them (code ``"invalid_argument"``), the message lists them.
    """
    string = text(value, name)
    options = list(allowed)
    if string not in options:
        raise WrongValueError(
            f"{name} must be one of {', '.join(map(repr, options))}, not {string!r}",
            code=INVALID_ARGUMENT,
            field=name,
        )
    return string
