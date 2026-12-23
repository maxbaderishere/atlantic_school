"""``input()`` for programs in the IDE: the page shows the question and gives back what the student typed.

Python's own ``input`` reads the keyboard of a terminal, which a browser does not have. Only the
browser worker calls ``install_input``, once after the package is unpacked; elsewhere ``input`` stays
the one of Python.
"""

import builtins
import os
import sys

__all__: list[str] = []


def install_input() -> None:
    """Make ``input`` ask the student through the page. Safe to repeat."""
    builtins.input = _input


def _input(prompt: object = "", /) -> str:
    """Show ``prompt`` in the console, wait for the student's answer and return it as text.

    Raises:
        KeyboardInterrupt: Stop was pressed instead of answering.
    """
    import js
    import pyodide_js

    # Pyodide keeps a line printed without "\n" until fsync: it would appear after the question
    sys.stdout.flush()
    os.fsync(sys.stdout.fileno())
    answer: str | None = js.askInput(str(prompt))
    pyodide_js.checkInterrupt()
    if answer is None:
        raise KeyboardInterrupt
    return answer
