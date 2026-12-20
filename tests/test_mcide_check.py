"""Mistakes found before a run (pylib/mcide_check.py): syntax, unknown names, unknown mc members."""

from pathlib import Path
from typing import Any

import pytest
from mcide_check import check, public_names

from tests.test_assets_mc_api import write_package

PUBLIC = public_names()


def found(source: str) -> list[dict[str, Any]]:
    return check(source, PUBLIC)


def short(source: str) -> list[tuple[Any, ...]]:
    """(kind, name, suggestion, where) per mistake."""
    return [(m["kind"], m["name"], m["suggestion"], m["where"]) for m in found(source)]


def test_a_correct_program_has_no_mistakes() -> None:
    source = """\
import random
from mc.world import place

def build(height, block="stone"):
    for y in range(height):
        place(0, 64 + y, 0, block)

размер = random.randint(1, 5)
build(размер)
mc.player.message(f"Готово: {размер}")
try:
    mc.world.fill(0, 64, 0, 3, 3, 3, "glass", mode="hollow")
except mc.errors.OutOfWorldError as error:
    print(error.code)
match размер:
    case 1 | 2 as small:
        print(small)
    case {"a": 1, **rest}:
        print(rest)
squares = [n * n for n in range(3)]
print(__name__, squares, ValueError)
"""
    assert found(source) == []


def test_a_syntax_error_is_the_only_mistake_reported() -> None:
    mistakes = found("x = plase\nif x == 1\n    pass\n")
    assert len(mistakes) == 1
    assert mistakes[0] | {"message": ""} == {
        "kind": "syntax",
        "line": 2,
        "column": 10,
        "end_line": 2,
        "end_column": 11,
        "message": "",
        "name": None,
        "suggestion": None,
        "where": None,
    }
    assert mistakes[0]["message"] == "expected ':'"


@pytest.mark.parametrize(
    "source",
    [
        'print("a)\n',
        "x = (1,\n",
        "def f():\npass\n",
        "  x = 1\n",
        "x = ]\n",
        "return 5\n",  # found by compile, not by the parser
        "дом = 1\nprint(дом x)\n",
    ],
)
def test_syntax_errors_have_a_range_inside_the_text(source: str) -> None:
    [mistake] = found(source)
    lines = source.split("\n")
    assert mistake["kind"] == "syntax" and mistake["message"]
    assert 1 <= mistake["line"] <= len(lines)
    assert 1 <= mistake["column"] < mistake["end_column"] or mistake["end_line"] > mistake["line"]


def test_a_typo_gets_the_closest_name() -> None:
    assert short("height = 5\nprint(heigth)\n") == [("unknown_name", "heigth", "height", None)]
    assert short("pirnt(1)\n") == [("unknown_name", "pirnt", "print", None)]
    assert short("xyzzy\n") == [("unknown_name", "xyzzy", None, None)]


def test_an_mc_name_without_mc_says_where_it_is() -> None:
    assert short("place(0, 64, 0, 'stone')\n") == [("unknown_name", "place", None, "mc.world.place")]
    assert short("world.place(0, 64, 0, 'stone')\n") == [("unknown_name", "world", None, "mc.world")]
    assert found("from mc.world import *\nplace(0, 64, 0, 'a')\n") == []
    assert found("from mc import *\nteleport(0, 64, 0)\n") == []


def test_names_are_counted_per_file() -> None:
    assert found("def f():\n    return later\nlater = 1\n") == []
    assert found("from house import *\nbuild()\n") == [], "an unknown star import turns the check off"


def test_unknown_mc_members() -> None:
    assert short("mc.world.plase(0, 64, 0, 'a')\n") == [("unknown_member", "plase", "place", "mc.world")]
    assert short("mc.wrld.place(0, 64, 0, 'a')\n") == [("unknown_member", "wrld", "world", "mc")]
    # The internal errors: pointed to the student's own module
    assert short("mc._errors.MCError\n") == [("unknown_member", "_errors", "errors", "mc")]
    assert short("mc.world.execute\n") == [("unknown_member", "execute", None, "mc.world")]
    assert found("mc.errors.OutOfWorldError\nmc.models.Pos(1, 2, 3).x\nmc.place\n") == []
    assert found("mc = 5\nmc.anything\n") == [], "mc means something else here"


def test_positions_are_characters_from_one() -> None:
    [mistake] = found("дом = плохо\n")
    assert (mistake["line"], mistake["column"], mistake["end_line"], mistake["end_column"]) == (1, 7, 1, 12)
    [member] = found("x = mc.world.plase\n")
    assert (member["column"], member["end_column"]) == (14, 19)


def test_public_names_read_a_subpackage(tmp_path: Path) -> None:
    public = public_names(write_package(tmp_path))
    assert public["mc.world"] == {"place", "blocks"}
    assert public["mc.world.blocks"] == {"place"}
    assert "place" in public["mc"]
    assert "blocks" not in public["mc"]
