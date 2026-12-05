"""The manifest of ``mc`` for the IDE's hints is read from ``pylib/atlantic_school`` itself."""

import ast
from pathlib import Path

from app.assets import mc_api
from app.assets.bundle import PYLIB_DIR

MC_DIR = PYLIB_DIR / "atlantic_school"


def test_every_public_name_is_described() -> None:
    manifest = mc_api.build(MC_DIR)
    described = {item.name for item in [*manifest.functions, *manifest.classes]}
    exported = set()
    for module in mc_api.init_order(MC_DIR):
        tree = ast.parse((MC_DIR / f"{module}.py").read_text(encoding="utf-8"))
        exported |= set(mc_api.module_all(tree))
    assert described == exported


def test_modules_and_their_texts() -> None:
    modules = {module.name: module.doc for module in mc_api.build(MC_DIR).modules}
    assert list(modules) == ["mc", "errors", "models", "player", "utils", "world"]
    assert modules["world"].startswith("Functions of the `world` group"), "``x`` becomes `x`"


def test_place_signature_and_texts() -> None:
    place = next(f for f in mc_api.build(MC_DIR).functions if f.name == "place")
    assert [p.name for p in place.params] == ["x", "y", "z", "block", "mode", "world"]
    mode = place.params[4]
    assert mode.default == "None"
    assert mode.options == ["replace", "destroy", "keep"]
    assert place.params[0].default is None
    assert place.returns == "None"
    assert place.doc == "Place a block at (x, y, z)."
    assert place.params[3].doc == 'Block id, e.g. `"stone"` or `"minecraft:oak_planks"`.'
    assert mode.doc.startswith('How to treat the block already there: `"replace"`, `"destroy"`'), "lines joined"


def test_summary_is_the_first_paragraph_only() -> None:
    wait = next(f for f in mc_api.build(MC_DIR).functions if f.name == "wait")
    assert wait.doc == "Pause the program for the given number of seconds."
    assert wait.params[0].doc == "How long to wait; zero or less does not wait."


def test_aliases_are_expanded() -> None:
    get_pos = next(f for f in mc_api.build(MC_DIR).functions if f.name == "get_player_pos")
    assert get_pos.returns == "tuple[float, float, float, float, float]"


def test_classes() -> None:
    classes = {c.name: c for c in mc_api.build(MC_DIR).classes}
    pos = classes["Pos"]
    assert [p.name for p in pos.params] == ["x", "y", "z", "yaw", "pitch"]
    assert [m.name for m in pos.methods] == ["unpack"]
    assert "MCError" not in classes, "internal (atlantic_school._errors): not offered to the student"
    base = classes["MinecraftError"]
    assert [a.name for a in base.attributes] == ["code", "field"]
    assert [p.name for p in base.params] == ["message", "code", "field"]
    assert classes["OutOfWorldError"].bases == ["MinecraftError"]
    assert classes["WrongTypeError"].bases == ["MinecraftError", "TypeError"]
    assert classes["UnknownBlockError"].bases == ["WrongValueError"]


def test_docstring_sections() -> None:
    tree = ast.parse('''
def f(a, *args, b=1):
    """Do a thing
    over two lines.

    More details nobody reads in a hint.

    Args:
        a: The first,
            continued.
        *args: The rest.
        b (int): A number.

    Returns:
        Nothing.
    """
''')
    doc = mc_api.parse_docstring(tree.body[0])
    assert doc.summary == "Do a thing over two lines."
    assert doc.args == {"a": "The first, continued.", "args": "The rest.", "b": "A number."}


def test_script_prints_the_manifest(tmp_path: Path) -> None:
    import json
    import subprocess
    import sys

    script = Path(mc_api.__file__)
    out = subprocess.run([sys.executable, "-I", str(script), str(MC_DIR)],
                         capture_output=True, text=True, check=True).stdout
    assert json.loads(out) == json.loads(mc_api.to_json(mc_api.build(MC_DIR)))
