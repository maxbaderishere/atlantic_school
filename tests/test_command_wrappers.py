"""Every command the API accepts has a function in the student's mc module, and the other way round.

A command without a wrapper is unreachable from the IDE; a wrapper without a command fails on every
call. With the wrapper in ``__all__``, the IDE's hints offer it on their own (app/assets/mc_api.py).
"""

import ast
from pathlib import Path

from app.assets.bundle import PYLIB_DIR
from tests.test_command_examples import _all_commands


MC_DIR = PYLIB_DIR / "atlantic_school"


def wrapped_commands(mc_dir: Path = MC_DIR) -> dict[str, str]:
    """``type.name`` of every ``execute("<type>", "<name>", ...)`` call -> the public function making it.

    The function is named by its module's path in the package: ``world.blocks.place``.
    """
    found = {}
    for path in sorted(mc_dir.rglob("*.py")):
        if path.stem.startswith("_"):
            continue
        module = ".".join(path.relative_to(mc_dir).with_suffix("").parts)
        for function in ast.parse(path.read_text(encoding="utf-8")).body:
            if not isinstance(function, ast.FunctionDef):
                continue
            for node in ast.walk(function):
                if (isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id == "execute"
                        and len(node.args) >= 2 and all(isinstance(arg, ast.Constant) for arg in node.args[:2])):
                    found[f"{node.args[0].value}.{node.args[1].value}"] = f"{module}.{function.name}"
    return found


def test_every_command_has_a_wrapper_and_back() -> None:
    assert set(wrapped_commands()) == _all_commands()


def test_wrappers_are_public() -> None:
    for command, wrapper in wrapped_commands().items():
        module, name = wrapper.rsplit(".", 1)
        tree = ast.parse(MC_DIR.joinpath(*module.split(".")).with_suffix(".py").read_text(encoding="utf-8"))
        exported = next(ast.literal_eval(node.value) for node in tree.body
                        if isinstance(node, (ast.Assign, ast.AnnAssign)) and node.value is not None
                        and ast.unparse(node.targets[0] if isinstance(node, ast.Assign) else node.target) == "__all__")
        assert name in exported, f"{command}: {wrapper} is not in __all__"
