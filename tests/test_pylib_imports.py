"""Modules a student's program may not import (``pylib/atlantic_school/_imports.py``)."""

import builtins
import importlib
import types
from collections.abc import Callable
from typing import Any

import pytest

from tests.test_pylib_client import mc

__all__ = ["mc"]  # the fixture

PROJECT = "/home/project"


@pytest.fixture
def run(mc: types.ModuleType, monkeypatch: pytest.MonkeyPatch) -> Callable[..., dict[str, Any]]:
    """Run code as the student's main program, or as another file of the project."""
    monkeypatch.setattr(builtins, "__import__", builtins.__import__)  # put back after the test
    importlib.import_module("atlantic_school._imports").guard_imports(PROJECT)

    def execute(code: str, **names: str) -> dict[str, Any]:
        scope: dict[str, Any] = names or {"__name__": "__main__"}
        exec(compile(code, "main.py", "exec"), scope)
        return scope

    return execute


@pytest.mark.xfail(strict=True, reason="forbidden modules")
@pytest.mark.parametrize(
    ("code", "module"),
    [
        ("import os", "os"),
        ("import os.path as p", "os"),
        ("from os import system", "os"),
        ("import subprocess", "subprocess"),
        ("import socket", "socket"),
        ("import ctypes", "ctypes"),
        ("import importlib", "importlib"),
        ("import js", "js"),
        ("from pyodide.http import open_url", "pyodide"),
        ("import pyodide_js", "pyodide_js"),
        ("import micropip", "micropip"),
        ("__import__('os')", "os"),
    ],
)
def test_the_student_is_told_the_module_is_closed(
    mc: types.ModuleType, run: Callable[..., dict[str, Any]], code: str, module: str
) -> None:
    with pytest.raises(mc.errors.ForbiddenModuleError) as caught:
        run(code)

    assert (caught.value.code, caught.value.field) == ("forbidden_module", module)


@pytest.mark.xfail(strict=True, reason="forbidden modules")
def test_another_file_of_the_project_may_not_import_them_either(
    mc: types.ModuleType, run: Callable[..., dict[str, Any]]
) -> None:
    with pytest.raises(mc.errors.ForbiddenModuleError):
        run("import os", __name__="house", __file__=f"{PROJECT}/house.py")


@pytest.mark.xfail(strict=True, reason="forbidden modules")
def test_modules_for_lessons_still_work(run: Callable[..., dict[str, Any]]) -> None:
    # Python's own modules import os for themselves
    scope = run("import random, math, time, json, tempfile\nimport atlantic_school as mc\nn = math.floor(2.5)")

    assert scope["n"] == 2
