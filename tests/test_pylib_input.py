"""``input()`` of the student's program: the page asks the student, the program waits for the answer."""

import builtins
import importlib
import types
from collections.abc import Callable
from typing import Any

import pytest

from tests.test_pylib_client import mc

__all__ = ["mc"]  # the fixture


@pytest.fixture
def ask(mc: types.ModuleType, monkeypatch: pytest.MonkeyPatch) -> Callable[[str | None], list[str]]:
    """Install ``input`` with a page that gives this answer (None: Stop); returns the questions."""

    def install(answer: str | None) -> list[str]:
        questions: list[str] = []

        def ask_input(prompt: str) -> str | None:
            questions.append(prompt)
            return answer

        monkeypatch.setattr(mc.js, "askInput", ask_input, raising=False)
        monkeypatch.setattr(builtins, "input", builtins.input)  # put back after the test
        importlib.import_module("atlantic_school._input").install_input()
        return questions

    return install


def test_the_answer_is_always_text(ask: Callable[[str | None], list[str]]) -> None:
    questions = ask("7")
    assert input("Height: ") == "7"
    assert questions == ["Height: "]


@pytest.mark.parametrize(("prompt", "shown"), [((), ""), ((5,), "5")])
def test_the_question_may_be_missing_or_not_a_text(
    ask: Callable[[str | None], list[str]], prompt: tuple[Any, ...], shown: str
) -> None:
    questions = ask("")
    assert input(*prompt) == ""
    assert questions == [shown]


def test_text_printed_before_the_question_is_shown_first(
    ask: Callable[[str | None], list[str]], monkeypatch: pytest.MonkeyPatch
) -> None:
    ask("7")
    done: list[object] = []
    stdout = types.SimpleNamespace(flush=lambda: done.append("flush"), fileno=lambda: 1)
    monkeypatch.setattr("sys.stdout", stdout)
    monkeypatch.setattr("os.fsync", done.append)
    input("Height: ")
    assert done == ["flush", 1], "Pyodide shows an unfinished line only after fsync"


def test_stop_ends_the_program_that_waits(ask: Callable[[str | None], list[str]]) -> None:
    ask(None)
    with pytest.raises(KeyboardInterrupt):
        input("Height: ")
