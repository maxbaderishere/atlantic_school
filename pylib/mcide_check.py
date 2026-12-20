"""Mistakes in the student's code found before a run: for the IDE to underline as they type.

Runs in the IDE's language worker (pylib/mcide_hints.py ``Hints.check``) and in pytest; the code
is only read (``compile`` and ``ast``), never run. Three kinds, most serious first:

- ``syntax``: Python cannot read the file (``compile`` raised ``SyntaxError``). The only one
  reported then: the rest of the file cannot be read.
- ``unknown_name``: a name that nothing in the file defines, imports or Python has built in:
  a typo (``plase``), or an ``mc`` name used without ``mc.`` (``place`` -> ``mc.world.place``).
  Checked per file, not per scope: a name defined anywhere in the file counts, so a name used
  before its definition is not reported (fewer false alarms for a beginner). Off when the file
  has ``from <module> import *`` of anything but ``mc``, whose names are known. The package is also
  written ``atlantic_school``: ``import atlantic_school as mc`` and ``from atlantic_school import *``
  count like ``import mc`` and ``from mc import *``.
- ``unknown_member``: ``mc.<name>`` or ``mc.<module>.<name>`` that ``mc`` does not offer
  (``mc.world.plase``, ``mc._errors``). Only while the file does not give ``mc`` another value.

Each mistake comes with a ``suggestion`` (the closest known name, difflib) when there is one.
Positions are the editor's: lines and columns from 1, columns in characters, the end exclusive.
"""

import ast
import builtins
import difflib
import importlib.util
from pathlib import Path
from typing import Any

__all__ = ["check", "public_names"]

PACKAGE = "mc"
"""Always defined: the run worker's prelude runs ``import atlantic_school as mc``."""

MODULE = "atlantic_school"
"""The real package that the name ``mc`` stands for."""

Json = dict[str, Any]

BUILTIN_NAMES = frozenset(dir(builtins))


def public_names(package_dir: Path | None = None) -> dict[str, frozenset[str]]:
    """Names each ``mc`` module offers: its ``__all__``; for ``mc``, all of them and the submodules.

    A subpackage (``world/``) offers the ``__all__`` of its modules and their names (``blocks``);
    each of its modules is a key too (``mc.world.blocks``). ``mc`` offers its own submodules and
    every name of their ``__all__``, not the modules of a subpackage.
    Read with ``ast``: importing ``mc.utils`` needs the ``js`` module of the run worker.

    Args:
        package_dir: The package folder; the installed ``atlantic_school`` when omitted.
    """
    if package_dir is None:
        spec = importlib.util.find_spec(MODULE)
        if spec is None or not spec.submodule_search_locations:
            return {}
        package_dir = Path(next(iter(spec.submodule_search_locations)))
    names: dict[str, frozenset[str]] = {}
    submodules: set[str] = set()
    everything: set[str] = set()
    for path in sorted(package_dir.iterdir()):
        if path.name.startswith("_"):
            continue
        if path.suffix == ".py" and (exported := _module_all(path)) is not None:
            names[f"{PACKAGE}.{path.stem}"] = exported
            submodules.add(path.stem)
            everything |= exported
        elif (path / "__init__.py").is_file():
            modules = {
                f"{PACKAGE}.{path.name}.{sub.stem}": exported
                for sub in sorted(path.glob("*.py"))
                if not sub.stem.startswith("_") and (exported := _module_all(sub)) is not None
            }
            inside = frozenset[str]().union(*modules.values())
            names[f"{PACKAGE}.{path.name}"] = inside | {name.rsplit(".", 1)[1] for name in modules}
            names.update(modules)
            submodules.add(path.name)
            everything |= inside
    names[PACKAGE] = frozenset(submodules | everything)
    return names


def service_params() -> dict[str, frozenset[str]]:
    """Arguments the student is not told of, per submodule of ``mc``: its ``__service_params__``."""
    spec = importlib.util.find_spec(MODULE)
    if spec is None or not spec.submodule_search_locations:
        return {}
    hidden: dict[str, frozenset[str]] = {}
    for path in sorted(Path(next(iter(spec.submodule_search_locations))).iterdir()):
        source = path / "__init__.py" if path.is_dir() else path
        if path.name.startswith("_") or source.suffix != ".py" or not source.is_file():
            continue
        for node in ast.parse(source.read_text(encoding="utf-8")).body:
            if (
                isinstance(node, ast.Assign)
                and isinstance(node.targets[0], ast.Name)
                and node.targets[0].id == "__service_params__"
            ):
                hidden[f"{PACKAGE}.{path.stem}"] = frozenset(ast.literal_eval(node.value))
    return hidden


def _module_all(path: Path) -> frozenset[str] | None:
    """The module's ``__all__``, or None when it has none."""
    for node in ast.parse(path.read_text(encoding="utf-8")).body:
        target = (
            node.targets[0]
            if isinstance(node, ast.Assign)
            else node.target
            if isinstance(node, ast.AnnAssign)
            else None
        )
        if isinstance(target, ast.Name) and target.id == "__all__" and node.value is not None:
            return frozenset(ast.literal_eval(node.value))
    return None


def check(source: str, public: dict[str, frozenset[str]]) -> list[Json]:
    """The mistakes of one file.

    Args:
        source: The file's text.
        public: ``public_names()``.

    Returns:
        ``{"kind", "line", "column", "end_line", "end_column", "message", "name", "suggestion",
        "where"}`` per mistake: ``message`` is Python's (for ``syntax``), ``name`` the unknown name,
        ``suggestion`` the closest known one or None, ``where`` the full ``mc`` path of a name that
        is in ``mc`` (``"mc.world.place"``) or None.
    """
    lines = source.split("\n")
    try:
        tree = ast.parse(source)
        compile(tree, "<student>", "exec", dont_inherit=True)  # also 'return' outside a function
    except SyntaxError as error:
        return [_syntax(error, lines)]
    except ValueError as error:  # a NUL character in the text
        return [_mistake("syntax", 1, 1, 1, len(lines[0]) + 1, message=str(error))]
    bound, stars = _definitions(tree, public)
    mistakes = []
    if not stars:
        mistakes += _unknown_names(tree, bound | {PACKAGE}, public, lines)
    if PACKAGE not in bound:
        mistakes += _unknown_members(tree, public, lines)
    return sorted(mistakes, key=lambda mistake: (mistake["line"], mistake["column"]))


def _mistake(kind: str, line: int, column: int, end_line: int, end_column: int, **extra: Any) -> Json:
    return {
        "kind": kind,
        "line": line,
        "column": column,
        "end_line": end_line,
        "end_column": end_column,
        "message": extra.get("message", ""),
        "name": extra.get("name"),
        "suggestion": extra.get("suggestion"),
        "where": extra.get("where"),
    }


def _syntax(error: SyntaxError, lines: list[str]) -> Json:
    """Where to underline a syntax error: Python's range, or the rest of the line when it is odd."""
    line = min(max(error.lineno or 1, 1), len(lines))
    text = lines[line - 1]
    column = min(max(error.offset or 1, 1), len(text) + 1)
    end_line = error.end_lineno if error.end_lineno == line else line
    end_column = error.end_offset if error.end_lineno == line and error.end_offset else 0
    if end_column <= column:
        end_column = len(text) + 1 if column <= len(text) else column + 1
    return _mistake("syntax", line, column, end_line, end_column, message=error.msg)


def _definitions(tree: ast.Module, public: dict[str, frozenset[str]]) -> tuple[set[str], bool]:
    """Every name the file binds anywhere, and whether it star-imports something unknown."""
    defined: set[str] = set()
    stars = False
    for node in ast.walk(tree):
        if isinstance(node, ast.Name) and isinstance(node.ctx, (ast.Store, ast.Del)):
            defined.add(node.id)
        elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            defined.add(node.name)
        elif isinstance(node, ast.arg):
            defined.add(node.arg)
        elif isinstance(node, ast.ExceptHandler) and node.name:
            defined.add(node.name)
        elif isinstance(node, (ast.Global, ast.Nonlocal)):
            defined.update(node.names)
        elif isinstance(node, (ast.MatchAs, ast.MatchStar)) and node.name:
            defined.add(node.name)
        elif isinstance(node, ast.MatchMapping) and node.rest:
            defined.add(node.rest)
        elif isinstance(node, (ast.TypeVar, ast.ParamSpec, ast.TypeVarTuple)):
            defined.add(node.name)
        elif isinstance(node, ast.Import):
            for alias in node.names:
                if alias.asname in (None, PACKAGE) and alias.name == PACKAGE:
                    continue  # `import mc`: the prelude's binding again
                if alias.asname == PACKAGE and alias.name == MODULE:
                    continue  # `import atlantic_school as mc`: the same
                defined.add(alias.asname or alias.name.split(".")[0])
        elif isinstance(node, ast.ImportFrom):
            for alias in node.names:
                if alias.name != "*":
                    defined.add(alias.asname or alias.name)
                elif node.level == 0 and _as_mc(node.module) in public:
                    defined.update(public[_as_mc(node.module)])
                else:
                    stars = True
    return defined, stars


def _as_mc(module: str | None) -> str | None:
    """``atlantic_school.world`` -> ``mc.world``: the key of ``public``; anything else as it is."""
    if module == MODULE or (module is not None and module.startswith(MODULE + ".")):
        return PACKAGE + module[len(MODULE) :]
    return module


def _unknown_names(
    tree: ast.Module, defined: set[str], public: dict[str, frozenset[str]], lines: list[str]
) -> list[Json]:
    known = sorted(defined | {name for name in BUILTIN_NAMES if not name.startswith("_")})
    mistakes = []
    for node in ast.walk(tree):
        if not (isinstance(node, ast.Name) and isinstance(node.ctx, ast.Load)):
            continue
        if node.id in defined or node.id in BUILTIN_NAMES:
            continue
        line, column, end_line, end_column = _position(node, lines)
        where = _where_in_mc(node.id, public)
        mistakes.append(
            _mistake(
                "unknown_name",
                line,
                column,
                end_line,
                end_column,
                name=node.id,
                suggestion=None if where else _closest(node.id, known),
                where=where,
            )
        )
    return mistakes


def _unknown_members(tree: ast.Module, public: dict[str, frozenset[str]], lines: list[str]) -> list[Json]:
    submodules = {name.removeprefix(f"{PACKAGE}.") for name in public if name != PACKAGE}
    mistakes = []
    for node in ast.walk(tree):
        if not isinstance(node, ast.Attribute):
            continue
        parent = _dotted(node.value)
        if parent == [PACKAGE]:
            offered = public.get(PACKAGE, frozenset())
        elif len(parent) == 2 and parent[0] == PACKAGE and parent[1] in submodules:
            offered = public[f"{PACKAGE}.{parent[1]}"]
        else:
            continue
        if node.attr in offered:
            continue
        line, _, end_line, end_column = _position(node, lines)
        column = max(end_column - len(node.attr), 1)  # the attribute's own name, after the dot
        mistakes.append(
            _mistake(
                "unknown_member",
                line,
                column,
                end_line,
                end_column,
                name=node.attr,
                suggestion=_closest(node.attr, sorted(offered)),
                where=".".join(parent),
            )
        )
    return mistakes


def _dotted(node: ast.expr) -> list[str]:
    """``mc.world`` -> ``["mc", "world"]``; anything but a dotted name -> ``[]``."""
    parts: list[str] = []
    while isinstance(node, ast.Attribute):
        parts.insert(0, node.attr)
        node = node.value
    return [node.id, *parts] if isinstance(node, ast.Name) else []


def _where_in_mc(name: str, public: dict[str, frozenset[str]]) -> str | None:
    """``"place"`` -> ``"mc.world.place"``: where an mc name is, for a name used without ``mc.``."""
    if name not in public.get(PACKAGE, frozenset()):
        return None
    for module, names in sorted(public.items()):
        if module != PACKAGE and name in names:
            return f"{module}.{name}"
    return f"{PACKAGE}.{name}"  # a submodule


def _closest(name: str, known: list[str]) -> str | None:
    matches = difflib.get_close_matches(name, known, n=1, cutoff=0.7)
    return matches[0] if matches else None


def _position(node: ast.expr, lines: list[str]) -> tuple[int, int, int, int]:
    """The node's range in characters from 1: ``ast`` counts columns in UTF-8 bytes."""
    end_lineno = node.end_lineno or node.lineno
    end_col = node.end_col_offset if node.end_col_offset is not None else node.col_offset
    return (
        node.lineno,
        _chars(lines, node.lineno, node.col_offset) + 1,
        end_lineno,
        _chars(lines, end_lineno, end_col) + 1,
    )


def _chars(lines: list[str], line: int, byte_offset: int) -> int:
    return len(lines[line - 1].encode("utf-8")[:byte_offset].decode("utf-8", errors="ignore"))
