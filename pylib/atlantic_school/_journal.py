"""The commands the server has carried out during the run, for the check of a lesson task.

The IDE's worker clears the journal before the program and reads it after.
"""

import json
from collections import deque
from typing import Any

__all__: list[str] = []

_MAX_WEIGHT = 50_000
"""Total weight of the commands kept; the oldest are dropped beyond it."""
_HEAVY_ARGS = "blocks"
"""The argument of ``place_many``: such a command weighs as many as it has blocks, others weigh 1."""

_entries: deque[tuple[int, str]] = deque()
_total = 0


def record(type_: str, name: str, args: dict[str, Any]) -> None:
    """Remember a command that the server has carried out.

    It is stored as JSON at once, so a later change of ``args`` does not touch it.

    Args:
        type_: Command group, such as ``"world"``.
        name: Command name within the group.
        args: Command arguments, as they were sent.
    """
    global _total
    blocks = args.get(_HEAVY_ARGS)
    weight = max(len(blocks), 1) if isinstance(blocks, list) else 1
    _entries.append((weight, json.dumps({"type": type_, "name": name, "args": args})))
    _total += weight
    # The last command stays even when it alone is heavier than the limit
    while _total > _MAX_WEIGHT and len(_entries) > 1:
        _total -= _entries.popleft()[0]


def clear() -> None:
    """Forget the commands of the previous run."""
    global _total
    _entries.clear()
    _total = 0


def dump() -> str:
    """Return the commands in the order they were sent, as a JSON array."""
    return "[" + ",".join(entry for _, entry in _entries) + "]"
