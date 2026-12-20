"""Short, per-player replay windows for McConstructor in the single API process."""

from collections import OrderedDict, deque
from dataclasses import dataclass, field
from time import monotonic
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class EventPoll(BaseModel):
    """Omit the cursor to start at the live edge. Each run keeps its own cursor."""

    model_config = ConfigDict(extra="forbid")
    cursor: int | None = Field(default=None, ge=0, strict=True)


@dataclass
class _Stream:
    expires: float = 0
    cursor: int = 0
    history: deque[tuple[int, dict[str, Any]]] = field(default_factory=lambda: deque(maxlen=128))


class PlayerEvents:
    """Only active players need a buffer. Keep it for a minute after their last poll."""

    def __init__(self) -> None:
        self._streams: OrderedDict[str, _Stream] = OrderedDict()

    def publish(self, data: dict[str, Any]) -> None:
        nick = data.get("nick")
        if not isinstance(nick, str) or data.get("kind") not in ("break", "place", "click", "step", "sneak"):
            return
        stream = self._streams.get(nick.lower())
        if stream is None or monotonic() > stream.expires:
            return
        if not isinstance(data.get("block"), str) or not all(
            type(data.get(k)) is int for k in ("x", "y", "z")
        ):
            return
        stream.cursor += 1
        stream.history.append((stream.cursor, {k: data[k] for k in ("kind", "x", "y", "z", "block")}))

    def poll(self, nick: str, cursor: int | None) -> dict[str, Any]:
        key = nick.lower()
        now = monotonic()
        stream = self._streams.pop(key, None)
        if stream is None or now > stream.expires:
            stream = _Stream()
        stream.expires = now + 60
        self._streams[key] = stream
        while len(self._streams) > 2048 or next(iter(self._streams.values())).expires < now:
            self._streams.popitem(last=False)
        events = [] if cursor is None else [event for seq, event in stream.history if seq > cursor]
        return {"cursor": stream.cursor, "events": events}
