"""Describes the exception that ended the student's program, for the IDE page.

Not for students: the worker calls ``describe(sys.last_exc, "main.py")`` after a failed
run and sends the result to the page, which explains the error in the student's language
and points at the block or line where it happened.
"""

from typing import Any

from atlantic_school.errors import MinecraftError

__all__: list[str] = []


def describe(exc: BaseException, entry: str) -> dict[str, Any]:
    """Return what the page needs to explain an exception.

    Args:
        exc: The exception that ended the program.
        entry: File name of the student's program, such as ``"main.py"``.

    Returns:
        A JSON-ready dict: ``type`` (class name), ``message`` (``str(exc)``),
        ``code`` and ``field`` (of a ``MinecraftError``, else None), ``name`` (the
        missing name of a ``NameError``, else None) and ``line`` (the last line of
        ``entry`` the error passed through, None when it did not pass through it).
    """
    is_mc_error = isinstance(exc, MinecraftError)
    return {
        "type": type(exc).__name__,
        "message": str(exc),
        "code": exc.code if is_mc_error else None,
        "field": exc.field if is_mc_error else None,
        "name": exc.name if isinstance(exc, NameError) else None,
        "line": _last_line_in(exc, entry),
    }


def _last_line_in(exc: BaseException, entry: str) -> int | None:
    """Return the line of the deepest frame of ``entry`` in the traceback.

    Args:
        exc: The exception.
        entry: The student's file name.

    Returns:
        The line number, or None when no frame is in ``entry``.
    """
    line = None
    tb = exc.__traceback__
    while tb is not None:
        filename = tb.tb_frame.f_code.co_filename
        if filename == entry or filename.endswith(f"/{entry}"):
            line = tb.tb_lineno
        tb = tb.tb_next
    return line
