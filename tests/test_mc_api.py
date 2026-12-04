"""``static/js/ide/mc-api.js`` describes the ``mc`` module as it is now."""

import ast

from tools import mc_api


def test_committed_file_is_up_to_date() -> None:
    committed = mc_api.OUTPUT.read_text(encoding="utf-8")
    assert committed == mc_api.render(), "pylib/mc changed: run `uv run python -m tools.mc_api`"


def test_every_public_name_is_described() -> None:
    api = mc_api.build()
    described = {item.name for group in api.values() for item in group}
    exported = set()
    for module in mc_api.init_order():
        tree = ast.parse((mc_api.MC_DIR / f"{module}.py").read_text(encoding="utf-8"))
        exported |= set(mc_api.module_all(tree))
    assert described == exported


def test_place_signature() -> None:
    place = next(f for f in mc_api.build()["functions"] if f.name == "place")
    assert [p.name for p in place.params] == ["x", "y", "z", "block", "mode", "world"]
    mode = place.params[4]
    assert mode.default == "None"
    assert mode.options == ["replace", "destroy", "keep"]
    assert place.params[0].default is None
    assert place.returns == "None"


def test_aliases_are_expanded() -> None:
    get_pos = next(f for f in mc_api.build()["functions"] if f.name == "get_player_pos")
    assert get_pos.returns == "tuple[float, float, float, float, float]"


def test_classes() -> None:
    classes = {c.name: c for c in mc_api.build()["classes"]}
    pos = classes["Pos"]
    assert [p.name for p in pos.params] == ["x", "y", "z", "yaw", "pitch"]
    assert [m.name for m in pos.methods] == ["unpack"]
    assert "MCError" not in classes, "internal (mc._errors): not offered to the student"
    base = classes["MinecraftError"]
    assert [a["name"] for a in base.attributes] == ["code", "field"]
    assert [p.name for p in base.params] == ["message", "code", "field"]
    assert classes["OutOfWorldError"].bases == ["MinecraftError"]
    assert classes["WrongTypeError"].bases == ["MinecraftError", "TypeError"]
    assert classes["UnknownBlockError"].bases == ["WrongValueError"]
