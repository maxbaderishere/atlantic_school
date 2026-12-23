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
from tests.test_pylib_client import FakeXhr, mc, ok

__all__ = ["mc"]  # the fixture

LESSONS_DIR = PROJECT_ROOT / "web" / "src" / "lessons"
LOCALES = ("ru", "pt-br")
PANEL_COLUMNS = 36
"""Characters of code in a line of a hint, at the default width of the lesson panel."""
HINT = re.compile(r"^:::hint\n(.*?)^:::$", re.MULTILINE | re.DOTALL)
CODE = re.compile(r"^```python\n(.*?)^```$", re.MULTILINE | re.DOTALL)


def python_lessons() -> list[tuple[Path, dict[str, Any]]]:
    """The folders of the Python course with their ``lesson.json``, in the order of the course."""
    found = []
    for path in LESSONS_DIR.glob("*/lesson.json"):
        lesson = json.loads(path.read_text(encoding="utf-8"))
        if lesson["language"] == "python" and path.parent.name != "_template":
            found.append((path.parent, lesson))
    return sorted(found, key=lambda item: item[1]["order"])


def answer(folder: Path, step: str, locale: str) -> str:
    """The program in the last hint of a task."""
    hints = HINT.findall((folder / f"{step}.{locale}.md").read_text(encoding="utf-8"))
    assert hints, f"{folder.name}/{step}.{locale}.md has no hints"
    programs = CODE.findall(hints[-1])
    assert len(programs) == 1, f"{folder.name}/{step}.{locale}.md: the last hint must hold one program"
    return programs[0]


def run(program: str, name: str, package: types.ModuleType) -> list[dict[str, Any]]:
    """Run a program as the IDE does and return the commands it sent."""
    FakeXhr.sent = []
    FakeXhr.script = [("/api/execute", 200, ok({}), {})] * 200
    exec(compile(program, name, "exec"), {"__name__": "__main__", "mc": package})
    return [json.loads(request["body"]) for request in FakeXhr.sent]


def without_texts(commands: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The commands without the chat texts: those are translated."""
    return [{**command, "args": {}} if command["name"] == "message" else command for command in commands]


def test_course_starts_with_four_lessons() -> None:
    assert [lesson["order"] for _, lesson in python_lessons()][:4] == [1, 2, 3, 4]


def test_every_answer_runs_and_builds_the_same_in_both_languages(mc: types.ModuleType) -> None:
    for folder, lesson in python_lessons():
        for step in lesson["steps"]:
            if step["kind"] != "task":
                continue
            name = f"{folder.name}/{step['id']}"
            russian, portuguese = (run(answer(folder, step["id"], locale), name, mc) for locale in LOCALES)
            assert russian, f"{name}: the answer sends no command"
            assert without_texts(russian) == without_texts(portuguese), name


def test_every_starter_runs(mc: types.ModuleType) -> None:
    for folder, _ in python_lessons():
        starter = folder / "starter.json"
        if starter.exists():
            files = json.loads(starter.read_text(encoding="utf-8"))["files"]
            assert run(files["main.py"], folder.name, mc), f"{folder.name}: the starter sends no command"


def test_code_fits_the_lesson_panel() -> None:
    """A wrapped line loses its indentation on the screen, and in Python the indentation matters."""
    for folder, _ in python_lessons():
        for path in folder.glob("*.md"):
            for program in CODE.findall(path.read_text(encoding="utf-8")):
                for line in program.splitlines():
                    assert len(line) <= PANEL_COLUMNS, f"{folder.name}/{path.name}: {line}"
