"""IDE hints from Jedi (pylib/mcide_hints.py), on the same Jedi version as Pyodide's."""

import ast
import sys
from pathlib import Path

import jedi
import pytest
from jedi.api.classes import Completion
from mcide_hints import Hints, public_names

JEDI_IN_PYODIDE = "0.19.2"  # pyodide-lock.json of PYODIDE_URL in web/src/core/config.ts

WORLD_DIR = Path(__file__).resolve().parent.parent / "pylib" / "atlantic_school" / "world"
WORLD = sorted(
    (
        name
        for path in WORLD_DIR.glob("[!_]*.py")
        for node in ast.parse(path.read_text(encoding="utf-8")).body
        if isinstance(node, ast.AnnAssign)
        and node.value is not None
        and ast.unparse(node.target) == "__all__"
        for name in ast.literal_eval(node.value)
    ),
    key=str.lower,
)
"""The ``__all__`` of mc.world's modules, sorted as Jedi lists names: it grows with every world command."""

WORLD_MODULES = ["blocks", "effects", "entities"]
"""The modules of mc.world: offered after ``mc.world.`` next to its names."""

WORLD_DOT = sorted(WORLD + WORLD_MODULES, key=str.lower)
"""What ``mc.world.`` offers."""


@pytest.fixture
def hints(tmp_path: Path) -> Hints:
    project = Hints(tmp_path / "project")
    project.set_files(
        {
            "main.py": "",
            "house.py": "def build(width: int, height: int = 3) -> None:\n"
            '    """Build a house.\n\n    More text."""\n'
            "ROOF = 'red'\n_secret = 1\n",
        }
    )
    return project


def names_at_end(hints: Hints, source: str, path: str = "main.py") -> list[str]:
    """Completions at the end of the source."""
    lines = source.split("\n")
    return [item["name"] for item in hints.complete(source, path, len(lines), len(lines[-1]) + 1)]


def test_jedi_version_matches_pyodide() -> None:
    assert jedi.__version__ == JEDI_IN_PYODIDE


def test_public_names_of_mc() -> None:
    public = public_names()
    assert public["mc.world"] == set(WORLD_DOT)
    assert {"Entity", "spawn_entity"} <= public["mc.world.entities"]
    assert {"place", "fill", "get_block"} <= set(WORLD)
    assert {"world", "player", "place", "teleport", "errors", "OutOfWorldError"} <= public["mc"]
    assert not {"execute", "MCError", "_errors"} & public["mc"]
    assert "mc._errors" not in public


def test_mc_is_there_without_import(hints: Hints) -> None:
    assert names_at_end(hints, "mc.world.") == WORLD_DOT
    mc = names_at_end(hints, "mc.")
    assert {"world", "player", "place", "errors", "MinecraftError"} <= set(mc)
    assert not {"execute", "Atomics", "interruptState", "Literal", "whole", "MCError"} & set(mc)
    assert "OutOfWorldError" in names_at_end(hints, "mc.errors.")
    # The internal error: not offered even to a student who types the private name
    assert "_errors" not in names_at_end(hints, "mc._")
    assert names_at_end(hints, "mc._errors.") == []
    assert names_at_end(hints, "from atlantic_school.world import ") == WORLD


def test_types_after_a_dot(hints: Hints) -> None:
    assert "upper" in names_at_end(hints, "s = 'abc'\ns.")
    assert "append" in names_at_end(hints, "blocks = []\nblocks.")
    unpacked = "x, y, z, yaw, pitch = mc.player.get_player_pos()\nx."
    assert "is_integer" in names_at_end(hints, unpacked), "a float"
    error = "try:\n    pass\nexcept mc.errors.OutOfWorldError as error:\n    error."
    assert {"code", "field"} <= set(names_at_end(hints, error))
    assert "__class__" not in names_at_end(hints, error)
    assert "__class__" in names_at_end(hints, error + "__"), "shown once the student types _"


def test_the_students_files_and_classes(hints: Hints) -> None:
    assert names_at_end(hints, "import house\nhouse.") == ["build", "ROOF"]
    assert "house" in names_at_end(hints, "import hou")
    assert "mcide_hints" not in names_at_end(hints, "import mcide")
    own = (
        "class Tower:\n    def __init__(self):\n        self.height = 5\n    def grow(self):\n        pass\n"
        "t = Tower()\nt."
    )
    assert names_at_end(hints, own) == ["grow", "height"]


def test_files_are_rewritten_and_removed(hints: Hints, tmp_path: Path) -> None:
    hints.set_files({"main.py": "", "garden.py": "FLOWERS = 3\n"})
    assert not (tmp_path / "project" / "house.py").exists()
    assert names_at_end(hints, "import garden\ngarden.") == ["FLOWERS"]


def test_kinds_and_where_names_come_from(hints: Hints) -> None:
    items = {item["name"]: item for item in hints.complete("mc.world.pl", "main.py", 1, 12)}
    assert items["place"]["type"] == "function"
    assert items["place"]["full_name"] == "mc.world.blocks.place", "where it is defined"
    printed = {item["name"]: item for item in hints.complete("pri", "main.py", 1, 4)}
    assert printed["print"]["module"] == "builtins"


def test_signatures(hints: Hints) -> None:
    source = "import house\nhouse.build(1, "
    signature = hints.signatures(source, "main.py", 2, 16)
    assert signature is not None
    assert signature["label"] == "build(width: int, height: int=3) -> None"
    assert [signature["label"][start:end] for start, end in signature["params"]] == [
        "width: int",
        "height: int=3",
    ]
    assert signature["active"] == 1
    assert signature["doc"] == "Build a house."
    assert signature["full_name"] == "house.build"
    assert hints.signatures("x = 1", "main.py", 1, 6) is None


def test_service_arguments_are_not_shown(hints: Hints) -> None:
    """The student has one world: ``world`` still works, but nothing offers it."""
    call = 'mc.world.place(1, 2, 3, "stone", '
    offered = names_at_end(hints, call)
    assert "mode=" in offered
    assert "world=" not in offered
    signature = hints.signatures(call, "main.py", 1, len(call) + 1)
    assert signature is not None
    assert "world" not in signature["label"]
    assert signature["active"] == 4
    hover = hints.hover("mc.world.get_block", "main.py", 1, 12)
    assert hover is not None
    assert hover["signature"] == "get_block(x: float, y: float, z: float) -> str"


def test_hover_and_describe(hints: Hints) -> None:
    source = "import house\nhouse.build(2)"
    hover = hints.hover(source, "main.py", 2, 9)
    assert hover is not None
    assert hover["name"] == "build"
    assert hover["full_name"] == "house.build"
    assert hover["signature"] == "build(width: int, height: int=3) -> None"
    assert hover["doc"] == "Build a house."
    assert hints.hover("for i in range(3):\n    pass", "main.py", 1, 2) is None, "keywords"

    described = hints.describe("import house\nhouse.bu", "main.py", 2, 9, "build")
    assert described == {"signature": "build(width: int, height: int=3) -> None", "doc": "Build a house."}
    assert hints.describe("import house\nhouse.bu", "main.py", 2, 9, "gone") is None


def test_mc_in_the_current_folder_as_in_pyodide(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    # Pyodide unpacks mc.zip into the cwd, which is "" on sys.path: Jedi skips such an entry
    pylib = Path(__file__).resolve().parent.parent / "pylib"
    monkeypatch.chdir(pylib)
    monkeypatch.setattr(sys, "path", ["" if Path(entry).resolve() == pylib else entry for entry in sys.path])
    in_cwd = Hints(tmp_path / "project")
    assert names_at_end(in_cwd, "mc.world.") == WORLD_DOT


def test_line_numbers_match_the_editor(hints: Hints) -> None:
    # The hidden "import atlantic_school as mc" line must not shift what the student sees
    source = "a = 1\nb = 'x'\nb."
    assert "upper" in [item["name"] for item in hints.complete(source, "main.py", 3, 3)]


def test_a_name_jedi_cannot_infer_does_not_break_the_menu(
    hints: Hints, monkeypatch: pytest.MonkeyPatch
) -> None:
    # In Pyodide, Completion.type of some imports raises inside Jedi (CompiledValue has no py__path__).
    original = Completion.type

    def broken(self: Completion) -> str:
        if self.name == "build":
            raise AttributeError("'CompiledValue' object has no attribute 'py__path__'")
        return original.__get__(self)

    monkeypatch.setattr(Completion, "type", property(broken))
    items = hints.complete("import house\nhouse.", "main.py", 2, 7)
    assert {item["name"]: item["type"] for item in items} == {"build": "unknown", "ROOF": "statement"}
