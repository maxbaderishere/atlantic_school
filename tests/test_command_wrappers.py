"""Every command the API accepts has a function in the student's mc module, and the other way round.

A command without a wrapper is unreachable from the IDE; a wrapper without a command fails on every
call. With the wrapper in ``__all__``, the IDE's hints offer it on their own (app/modules/execution/assets/mc_api.py).
"""

import ast
from pathlib import Path

from app.modules.execution.assets.bundle import PYLIB_DIR
from tests.test_command_examples import _all_commands

MC_DIR = PYLIB_DIR / "atlantic_school"


def wrapped_commands(mc_dir: Path = MC_DIR) -> dict[str, str]:
    """``type.name`` of every ``execute("<type>", "<name>", ...)`` call -> the public function making it.

    The function is named by its module's path in the package: ``world.blocks.place``. A method of a class
    is named after the class too: ``world.entities.Entity.teleport``.
    """
    found = {}
    for path in sorted(mc_dir.rglob("*.py")):
        if path.stem.startswith("_"):
            continue
        module = ".".join(path.relative_to(mc_dir).with_suffix("").parts)
        for item in ast.parse(path.read_text(encoding="utf-8")).body:
            if isinstance(item, ast.FunctionDef):
                owners = [(item.name, item)]
            elif isinstance(item, ast.ClassDef):
                owners = [
                    (f"{item.name}.{method.name}", method)
                    for method in item.body
                    if isinstance(method, ast.FunctionDef)
                ]
            else:
                continue
            for name, function in owners:
                for node in ast.walk(function):
                    if (
                        isinstance(node, ast.Call)
                        and isinstance(node.func, ast.Name)
                        and node.func.id == "execute"
                        and len(node.args) >= 2
                        and isinstance(node.args[0], ast.Constant)
                        and isinstance(node.args[1], ast.Constant)
                    ):
                        found[f"{node.args[0].value}.{node.args[1].value}"] = f"{module}.{name}"
    return found


def test_every_command_has_a_wrapper_and_back() -> None:
    assert set(wrapped_commands()) == _all_commands()


def _called_names(function: ast.FunctionDef) -> set[str]:
    return {
        node.func.id
        for node in ast.walk(function)
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name)
    }


def test_wrappers_are_public() -> None:
    """A wrapper is public; a private module function (``_still_walking``) is fine if a public one calls it."""
    for command, wrapper in wrapped_commands().items():
        module, name = wrapper.rsplit(".", 1)
        owner = None
        if module.rsplit(".", 1)[-1][:1].isupper():  # a method: the class is the last part of the module path
            module, owner = module.rsplit(".", 1)
        tree = ast.parse(MC_DIR.joinpath(*module.split(".")).with_suffix(".py").read_text(encoding="utf-8"))
        exported = next(
            ast.literal_eval(node.value)
            for node in tree.body
            if isinstance(node, (ast.Assign, ast.AnnAssign))
            and node.value is not None
            and ast.unparse(node.targets[0] if isinstance(node, ast.Assign) else node.target) == "__all__"
        )
        if owner is None and name.startswith("_"):
            callers: list[ast.FunctionDef] = []
            for item in tree.body:
                if isinstance(item, ast.FunctionDef) and item.name in exported:
                    callers.append(item)
                elif isinstance(item, ast.ClassDef) and item.name in exported:
                    callers += [
                        m for m in item.body if isinstance(m, ast.FunctionDef) and not m.name.startswith("_")
                    ]
            assert any(name in _called_names(caller) for caller in callers), (
                f"{command}: {wrapper} is private and no public function or method of the module calls it"
            )
        elif owner is None:
            assert name in exported, f"{command}: {wrapper} is not in __all__"
        else:
            assert owner in exported, f"{command}: class {owner} is not in __all__"
            assert not name.startswith("_"), f"{command}: method {name} is not public"
