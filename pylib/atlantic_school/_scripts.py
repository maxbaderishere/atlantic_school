"""Scripts of McConstructor that run side by side, the way Scratch runs them.

Each "when run" stack of blocks becomes a generator function. It yields after each
command to the server and at the start of each loop pass, and waits with
``yield from pause(seconds)``. ``run_scripts`` steps the scripts in turn, one yield at
a time, so two stacks build together and a "repeat forever" does not hold up the others.

Everything stays in one thread and one worker: the ``mc`` functions stay synchronous,
Stop still interrupts the whole program, and the scripts share global variables.
Not for students: McConstructor's generated code imports it, ``__all__`` is empty.
"""

import time
from collections import deque
from collections.abc import Callable, Generator, Iterable
from contextvars import ContextVar
from typing import Any

from atlantic_school._checks import number, text, whole
from atlantic_school._client import poll_events
from atlantic_school.utils import wait
from atlantic_school.world.entities import Entity, _still_walking

__all__: list[str] = []

Script = Generator[float | None, None, None]
"""A running script: yields None when it has done a step, or the time it waits until."""

_WALK_POLL_SECONDS = 0.5

_clock: Callable[[], float] = time.monotonic
_sleep: Callable[[float], None] = wait


def pause(seconds: object) -> Generator[float, None, None]:
    """Wait inside a script while the other scripts go on.

    Args:
        seconds: How long to wait; zero or less does not wait.

    Yields:
        The moment the pause ends, by ``time.monotonic``, until it has come.

    Raises:
        WrongTypeError: ``seconds`` is not a number (code ``"not_a_number"``, field ``"seconds"``).
    """
    deadline = _clock() + number(seconds, "seconds")
    while _clock() < deadline:
        yield deadline


def walk_to(entity: Entity, x: object, y: object, z: object) -> Script:
    """Send an entity walking and wait until it gets there, while the other scripts go on.

    For the "walk to and wait" block. It is not ``entity.move_to(..., wait=True)``: that waits
    with the blocking ``mc.wait`` and would hold up every script, while this one pauses
    with ``yield from pause`` and lets the others run.

    Args:
        entity: The entity to send.
        x: X coordinate; rounded down to a whole block.
        y: Y coordinate; rounded down to a whole block.
        z: Z coordinate; rounded down to a whole block.

    Yields:
        The same values as ``pause``, until the entity has arrived.

    Raises:
        NoPathError: The entity cannot go there, the code says why (see ``Entity.move_to``),
            or it stopped on the way (codes ``"entity_stuck"``, ``"entity_frozen"``).
    """
    entity.move_to(x, y, z)  # type: ignore[arg-type]
    while True:
        yield from pause(_WALK_POLL_SECONDS)
        if not _still_walking(entity):
            return


def call_now(script: Script) -> object:
    """Run a function of McConstructor to its end at once and return its value.

    For a call where Python allows no ``yield`` (inside a list comprehension of
    "turn each item"): the other scripts wait meanwhile, and a pause inside sleeps.

    Args:
        script: The generator the function call made.

    Returns:
        What the function returns.
    """
    while True:
        try:
            deadline = next(script)
        except StopIteration as stop:
            return stop.value
        if deadline is not None:
            _sleep(max(0.0, deadline - _clock()))


class _StopScript(Exception):
    pass


class _StopAll(Exception):
    pass


class MissingEventError(Exception):
    """An event value was used outside a game handler."""


class InvalidIntervalError(Exception):
    """A repeating timer needs a positive interval."""


class _Feed:
    """One poll for all handlers, each with its own bounded backlog."""

    def __init__(self) -> None:
        self.cursor: int | None = None
        self.next_poll = 0.0
        self.queues: list[deque[dict[str, Any]]] = []

    def poll(self) -> None:
        if self.cursor is not None and _clock() < self.next_poll:
            return
        response = poll_events(self.cursor)
        self.cursor = response["cursor"]
        self.next_poll = _clock() + 0.15
        for queue in self.queues:
            queue.extend(response["events"])


class _Stack:
    def __init__(self, script: Script, feed: _Feed) -> None:
        self.script = script
        self.feed = feed
        self.queue: deque[dict[str, Any]] | None = None
        self.event: dict[str, Any] | None = None
        self.tick: float | None = None


_current: ContextVar[_Stack] = ContextVar("current_stack")


def event_value(key: str) -> Any:
    """Keep the triggering action visible in nested functions and across pauses."""
    event = _current.get().event
    if event is None:
        raise MissingEventError("Use this value inside a game event")
    return event[key]


def wait_event(kind: str, *args: object) -> Script:
    stack = _current.get()
    stack.event = None
    filters: dict[str, Any] = {"kind": kind}
    if len(args) == 3:
        for axis, value in zip("xyz", args, strict=True):
            filters[axis] = whole(value, axis)
    elif args:
        filters["block"] = text(args[0], "block").lower().removeprefix("minecraft:")
    if stack.queue is None:
        stack.queue = deque(maxlen=128)
        stack.feed.queues.append(stack.queue)
    while True:
        stack.feed.poll()
        while stack.queue:
            event = stack.queue.popleft()
            if filters.items() <= event.items():
                stack.event = event
                yield None
                return
        yield stack.feed.next_poll


def every(seconds: object) -> Script:
    """Keep a steady cadence, skipping missed ticks while a long handler finishes."""
    interval = number(seconds, "seconds")
    if interval <= 0:
        raise InvalidIntervalError("The interval must be positive")
    stack = _current.get()
    now = _clock()
    deadline = (stack.tick if stack.tick is not None else now) + interval
    if deadline <= now:
        deadline = now + interval
    stack.tick = deadline
    yield deadline
    while _clock() < deadline:
        yield deadline


def stop(all_scripts: bool) -> None:
    if all_scripts:
        raise _StopAll
    raise _StopScript


def run_scripts(scripts: Iterable[Callable[[], Script]]) -> None:
    """Run the scripts side by side until all of them end.

    Each round steps every script once, in order. When all the scripts left are
    pausing, the program sleeps until the nearest pause ends instead of spinning;
    Stop ends that sleep at once.

    Args:
        scripts: Generator functions, one per start, timer or game event stack.

    Raises:
        Exception: Whatever a script raises ends the whole program, as an error in a
            plain program would; the other scripts are not run on.
    """
    feed = _Feed()
    running = [_Stack(script(), feed) for script in scripts]
    while running:
        deadlines: list[float] = []
        busy = False
        for stack in list(running):
            token = _current.set(stack)
            try:
                deadline = next(stack.script)
            except _StopAll:
                return
            except (StopIteration, _StopScript):
                running.remove(stack)
                continue
            finally:
                _current.reset(token)
            if deadline is None:
                busy = True
            else:
                deadlines.append(deadline)
        if running and not busy:
            _sleep(max(0.0, min(deadlines) - _clock()))
