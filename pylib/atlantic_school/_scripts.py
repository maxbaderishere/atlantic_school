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

__all__: list[str] = []

Script = Generator[float | None, None, None]
"""A running script: yields None when it has done a step, or the time it waits until."""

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
