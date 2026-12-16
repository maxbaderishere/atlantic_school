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
from collections.abc import Callable, Generator, Iterable

from atlantic_school._checks import number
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


def run_scripts(scripts: Iterable[Callable[[], Script]]) -> None:
    """Run the scripts side by side until all of them end.

    Each round steps every script once, in order. When all the scripts left are
    pausing, the program sleeps until the nearest pause ends instead of spinning;
    Stop ends that sleep at once.

    Args:
        scripts: Generator functions, one per "when run" stack, top to bottom.

    Raises:
        Exception: Whatever a script raises ends the whole program, as an error in a
            plain program would; the other scripts are not run on.
    """
    running = [script() for script in scripts]
    while running:
        deadlines: list[float] = []
        busy = False
        for script in list(running):
            try:
                deadline = next(script)
            except StopIteration:
                running.remove(script)
                continue
            if deadline is None:
                busy = True
            else:
                deadlines.append(deadline)
        if running and not busy:
            _sleep(max(0.0, min(deadlines) - _clock()))
