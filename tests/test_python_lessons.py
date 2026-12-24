"""The Python course does what its texts promise: every answer runs in the student's ``mc`` module.

A student who opens the last hint of a task copies a whole program from it. It must work, and it must
build the same thing whichever language the lesson is read in.
"""

import json
import re
import types
from pathlib import Path
from typing import Any

from app.core.config import PROJECT_ROOT
from tests.student_world import run_program
from tests.test_pylib_client import mc

__all__ = ["mc"]  # the fixture

LESSONS_DIR = PROJECT_ROOT / "web" / "src" / "lessons"
LOCALES = ("ru", "pt-br")
PANEL_COLUMNS = 36
"""Characters of code in a line of a hint, at the default width of the lesson panel."""
HINT = re.compile(r"^:::hint\n(.*?)^:::$", re.MULTILINE | re.DOTALL)
CODE = re.compile(r"^```python\n(.*?)^```$", re.MULTILINE | re.DOTALL)
FILE_COMMENT = re.compile(r"# (\w+\.py)\n")


def python_lessons(*, include_archive: bool = True) -> list[tuple[Path, dict[str, Any]]]:
    """The folders of the Python course with their ``lesson.json``, in the order of the course."""
    found = []
    paths = list(LESSONS_DIR.glob("*/lesson.json"))
    if include_archive:
        paths.extend(LESSONS_DIR.glob("archive/*/lesson.json"))
    for path in paths:
        lesson = json.loads(path.read_text(encoding="utf-8"))
        if lesson["language"] == "python" and path.parent.name != "_template":
            found.append((path.parent, lesson))
    return sorted(found, key=lambda item: item[1]["order"])


def programs_of(hint: str) -> dict[str, str]:
    """The files in a hint: one program, or several that open with a comment such as ``# street.py``."""
    programs = CODE.findall(hint)
    if len(programs) == 1:
        return {"main.py": programs[0]}
    files = {}
    for program in programs:
        name = FILE_COMMENT.match(program)
        assert name, "each of several programs in a hint must open with the name of its file"
        files[name[1]] = program
    return files


def answer(folder: Path, step: str, locale: str = "ru") -> dict[str, str]:
    """The project in the last hint of a task: file name -> code."""
    hints = HINT.findall((folder / f"{step}.{locale}.md").read_text(encoding="utf-8"))
    assert hints, f"{folder.name}/{step}.{locale}.md has no hints"
    files = programs_of(hints[-1])
    assert "main.py" in files, f"{folder.name}/{step}.{locale}.md: the last hint must hold the whole program"
    return files


def without_texts(commands: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The commands without the texts and names: those are translated."""
    return [
        {**command, "args": {k: v for k, v in command["args"].items() if k not in ("text", "name")}}
        for command in commands
    ]


def test_every_answer_runs_and_builds_the_same_in_both_languages(mc: types.ModuleType) -> None:
    for folder, lesson in python_lessons():
        for step in lesson["steps"]:
            if step["kind"] != "task" or step["check"]["type"] == "none":
                continue
            name = f"{folder.name}/{step['id']}"
            russian, portuguese = (
                run_program(answer(folder, step["id"], locale), mc).commands for locale in LOCALES
            )
            assert russian, f"{name}: the answer sends no command"
            assert without_texts(russian) == without_texts(portuguese), name


def test_every_starter_runs(mc: types.ModuleType) -> None:
    for folder, _ in python_lessons():
        starter = folder / "starter.json"
        if starter.exists():
            files = json.loads(starter.read_text(encoding="utf-8"))["files"]
            assert run_program(files, mc).commands, f"{folder.name}: the starter sends no command"


def test_code_fits_the_lesson_panel() -> None:
    """A wrapped line loses its indentation on the screen, and in Python the indentation matters."""
    for folder, _ in python_lessons():
        for path in folder.glob("*.md"):
            for program in CODE.findall(path.read_text(encoding="utf-8")):
                for line in program.splitlines():
                    assert len(line) <= PANEL_COLUMNS, f"{folder.name}/{path.name}: {line}"
