"""Helpers that do not call the server."""

import pyodide_js
from js import Atomics, interruptState

from atlantic_school._checks import number

__all__ = ["wait"]

_MS_PER_SECOND = 1000


def wait(seconds: float) -> None:
    """Pause the program for the given number of seconds.

    ``time.sleep`` does not sleep in Pyodide, so the worker blocks on its
    interrupt buffer instead: Stop writes SIGINT there and calls
    ``Atomics.notify``, which ends the pause at once.

    Args:
        seconds: How long to wait; zero or less does not wait.

    Raises:
        WrongTypeError: ``seconds`` is not a number (code ``"not_a_number"``).
        KeyboardInterrupt: Stop was pressed before or during the pause.
    """
    if number(seconds, "seconds") > 0:
        # Sleeps while the buffer holds 0; returns at once if Stop already wrote SIGINT
        Atomics.wait(interruptState, 0, 0, seconds * _MS_PER_SECOND)
    pyodide_js.checkInterrupt()
