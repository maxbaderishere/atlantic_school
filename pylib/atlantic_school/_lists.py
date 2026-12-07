"""Lists of McConstructor's blocks, numbered from 1 as the student sees them.

Not for students: the generated code of the list blocks imports it, ``__all__`` is empty.
"""

import math

__all__: list[str] = []


def _check_list(items: object) -> list:
    """Return ``items`` when it is a list.

    Args:
        items: What the block was given as a list.

    Raises:
        TypeError: It is not a list.
    """
    if not isinstance(items, list):
        raise TypeError(f"this is not a list: {type(items).__name__}")
    return items


def _position(items: list, number: object, *, extra: int = 0) -> int:
    """Turn the student's item number (from 1) into a Python index (from 0).

    Args:
        items: The list.
        number: The item number as the student sees it.
        extra: How many numbers past the end are allowed (1 for insert).

    Raises:
        TypeError: The number is not a number.
        IndexError: The number is not a whole number or the list has no such item.
    """
    if isinstance(number, bool) or not isinstance(number, int | float):
        raise TypeError(f"the number of an item must be a number, not {type(number).__name__}")
    if not math.isfinite(number) or number != int(number):
        raise IndexError(f"the list has no item number {number}")
    n = int(number)
    if not 1 <= n <= len(items) + extra:
        raise IndexError(f"the list has no item number {n}: it has {len(items)}")
    return n - 1


def list_item(items: object, number: object) -> object:
    """Return the item with this number (from 1)."""
    lst = _check_list(items)
    return lst[_position(lst, number)]


def list_set(items: object, number: object, value: object) -> None:
    """Replace the item with this number (from 1)."""
    lst = _check_list(items)
    lst[_position(lst, number)] = value


def list_insert(items: object, number: object, value: object) -> None:
    """Insert the value before this number (from 1); ``len + 1`` appends."""
    lst = _check_list(items)
    lst.insert(_position(lst, number, extra=1), value)


def list_remove(items: object, number: object) -> None:
    """Remove the item with this number (from 1)."""
    lst = _check_list(items)
    del lst[_position(lst, number)]


def list_append(items: object, value: object) -> None:
    """Add the value to the end of the list."""
    _check_list(items).append(value)


def list_remove_value(items: object, value: object) -> None:
    """Remove the first item equal to the value.

    Raises:
        ValueError: The list has no such item.
    """
    lst = _check_list(items)
    if value not in lst:
        raise ValueError(f"the list has no item {value!r}")
    lst.remove(value)
