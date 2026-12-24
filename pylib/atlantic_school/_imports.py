"""Modules the student's program may not import: they reach the browser or the system, not the game.

Only the browser worker calls ``guard_imports``. This is an explanation for the student, not the
protection of the school: Python cannot be locked from the inside. What a program can really reach is
decided by its run token and by the Content-Security-Policy of the worker.
"""

import builtins
import sys
from typing import Any

from atlantic_school.errors import ForbiddenModuleError

__all__: list[str] = []

FORBIDDEN_MODULES = frozenset(
    {
        "ctypes",
        "importlib",
        "js",
        "micropip",
        "os",
        "pyodide",
        "pyodide_js",
        "socket",
        "subprocess",
    }
)

_python_import = builtins.__import__


def guard_imports(project_dir: str) -> None:
    """Refuse the forbidden modules to the student's files. Safe to repeat.

    Python's own modules and this package still import them: ``random`` needs ``os``.

    Args:
        project_dir: Folder of the student's files.
    """

    def guarded(name: str, *args: Any, **kwargs: Any) -> Any:
        module = name.partition(".")[0]
        if module in FORBIDDEN_MODULES and _is_students(sys._getframe(1).f_globals, project_dir):
            raise ForbiddenModuleError(
                f"The module {module} is closed in the IDE", code="forbidden_module", field=module
            )
        return _python_import(name, *args, **kwargs)

    builtins.__import__ = guarded


def _is_students(scope: dict[str, Any], project_dir: str) -> bool:
    """Whether the importing code is the main program or another file of the project."""
    return scope.get("__name__") == "__main__" or str(scope.get("__file__", "")).startswith(f"{project_dir}/")
