"""Hints of the Python IDE from Jedi: completions, signatures and hovers that know types.

Runs in the IDE's language worker (static/js/worker/lang-worker.js), in a Pyodide of its own,
and in pytest. Never in the worker that runs the student's code. Jedi only reads the code;
nothing of the student's runs here.

Positions are the editor's: lines and columns from 1. The worker runs ``import mc`` before the
student's code, so each file is read with that line on top, and line numbers are shifted by one.

What the student does not need is left out: names starting with ``_`` (unless the typed word
does), and names an ``mc`` module imports for itself (``execute``, ``Literal``, ``Atomics``): only
the names in its ``__all__``, plus the submodules for the ``mc`` package, are offered. The private
modules of ``mc`` (``mc._errors`` with ``MCError``, ``mc._client``) offer nothing at all.
"""

import ast
import importlib.util
from pathlib import Path
from typing import Any

import jedi
from jedi.api.environment import InterpreterEnvironment

__all__ = ["Hints"]

PRELUDE = "import mc\n"
"""What the run worker executes before the student's code (py-worker.js PRELUDE)."""

PRELUDE_LINES = PRELUDE.count("\n")

MAX_COMPLETIONS = 300
"""More than this is never read; Monaco filters what it gets as the student types on."""

HIDDEN_MODULES = frozenset({"mcide_hints"})
"""Modules on the worker's path that are not the student's business."""

Json = dict[str, Any]


def public_names() -> dict[str, frozenset[str]]:
    """Names each ``mc`` module offers: its ``__all__``; for ``mc``, all of them and the submodules.

    Read with ``ast``: importing ``mc.utils`` needs the ``js`` module of the run worker.
    """
    spec = importlib.util.find_spec("mc")
    if spec is None or not spec.submodule_search_locations:
        return {}
    package = Path(next(iter(spec.submodule_search_locations)))
    names: dict[str, frozenset[str]] = {}
    for path in sorted(package.glob("*.py")):
        if path.stem.startswith("_"):
            continue
        tree = ast.parse(path.read_text(encoding="utf-8"))
        for node in tree.body:
            target = (node.targets[0] if isinstance(node, ast.Assign)
                      else node.target if isinstance(node, ast.AnnAssign) else None)
            if isinstance(target, ast.Name) and target.id == "__all__" and node.value is not None:
                names[f"mc.{path.stem}"] = frozenset(ast.literal_eval(node.value))
    submodules = {name.removeprefix("mc.") for name in names}
    names["mc"] = frozenset(submodules).union(*names.values())
    return names


class Hints:
    """Jedi over the student's project: their files on disk, the open one as typed."""

    def __init__(self, project_dir: str | Path) -> None:
        """Remembers where the student's files go; nothing is read yet.

        Args:
            project_dir: An empty folder of the worker's file system for the student's files,
                so ``import house`` finds ``house.py``.
        """
        self._dir = Path(project_dir)
        self._dir.mkdir(parents=True, exist_ok=True)
        # mc is found where Python finds it: in Pyodide that is the cwd, which is "" on sys.path,
        # and Jedi skips such an entry; so its folder is given whole
        spec = importlib.util.find_spec("mc")
        mc_parent = [str(Path(next(iter(spec.submodule_search_locations))).parent)] if spec else []
        self._project = jedi.Project(path=str(self._dir), added_sys_path=mc_parent)
        self._environment = InterpreterEnvironment()
        self._public = public_names()

    def set_files(self, files: dict[str, str]) -> None:
        """Writes the project's files; a file no longer in the project is removed.

        Args:
            files: File name -> text, such as ``{"main.py": "...", "house.py": "..."}``.
        """
        for path in self._dir.glob("*.py"):
            if path.name not in files:
                path.unlink()
        for name, text in files.items():
            path = self._dir / name
            if not path.exists() or path.read_text(encoding="utf-8") != text:
                path.write_text(text, encoding="utf-8")

    def complete(self, source: str, path: str, line: int, column: int) -> list[Json]:
        """What may come at the cursor.

        Args:
            source: Text of the open file, as typed (may differ from the one on disk).
            path: Its name, such as ``"main.py"``.
            line: Cursor line, from 1.
            column: Cursor column, from 1.

        Returns:
            ``{"name", "type", "full_name", "module"}`` per name; ``type`` is Jedi's (``function``,
            ``class``, ``module``, ``instance``, ``statement``, ``param``, ``keyword``,
            ``property``, ``path``), ``module`` is where the name is defined (``builtins``
            for Python's own).
        """
        script = self._script(source, path)
        typed = self._typed_word(source, line, column)
        items = []
        for completion in script.complete(line + PRELUDE_LINES, column - 1):
            if not self._visible(completion, typed):
                continue
            parent = completion.parent()
            items.append({
                "name": completion.name,
                "type": completion.type,
                "full_name": completion.full_name,
                "module": completion.module_name,
                "parent": parent.full_name if parent is not None else None,
            })
            if len(items) == MAX_COMPLETIONS:
                break
        return items

    def describe(self, source: str, path: str, line: int, column: int, name: str) -> Json | None:
        """The signature and docstring of one completion, asked for when the menu shows it.

        Args:
            source, path, line, column: As for ``complete``.
            name: The completion's name.

        Returns:
            ``{"signature", "doc"}``, or None when the name is not there any more.
        """
        script = self._script(source, path)
        for completion in script.complete(line + PRELUDE_LINES, column - 1):
            if completion.name == name:
                return {"signature": self._signature_text(completion), "doc": first_paragraph(completion)}
        return None

    def signatures(self, source: str, path: str, line: int, column: int) -> Json | None:
        """The call around the cursor and the argument being typed.

        Returns:
            ``{"label", "params": [[start, end], ...], "active", "doc", "full_name"}``, where each
            pair is an argument's place in ``label``; None outside a call Jedi knows.
        """
        found = self._script(source, path).get_signatures(line + PRELUDE_LINES, column - 1)
        if not found:
            return None
        signature = found[0]
        parts = [param.to_string() for param in signature.params]
        start = len(signature.name) + 1
        ranges = []
        for part in parts:
            ranges.append([start, start + len(part)])
            start += len(part) + 2
        label = f"{signature.name}({', '.join(parts)})"
        returns = signature.to_string().rpartition(") -> ")
        if returns[1]:
            label += f" -> {returns[2]}"
        active = signature.index if signature.index is not None else -1
        return {
            "label": label,
            "params": ranges,
            "active": active,
            "doc": first_paragraph(signature),
            "full_name": signature.full_name,
        }

    def hover(self, source: str, path: str, line: int, column: int) -> Json | None:
        """What the name under the cursor is.

        Returns:
            ``{"name", "type", "full_name", "signature", "doc"}``; None on no name.
        """
        script = self._script(source, path)
        names = script.help(line + PRELUDE_LINES, column - 1)
        if not names:
            return None
        name = names[0]
        if name.type == "keyword":
            return None  # Python's own pages about keywords are long and in English
        return {
            "name": name.name,
            "type": name.type,
            "full_name": name.full_name,
            "signature": self._signature_text(name),
            "doc": first_paragraph(name),
        }

    def _script(self, source: str, path: str) -> jedi.Script:
        return jedi.Script(PRELUDE + source, path=str(self._dir / path),
                           project=self._project, environment=self._environment)

    @staticmethod
    def _typed_word(source: str, line: int, column: int) -> str:
        lines = source.split("\n")
        text = lines[line - 1][: column - 1] if 0 < line <= len(lines) else ""
        word = ""
        for char in reversed(text):
            if not (char.isalnum() or char == "_"):
                break
            word = char + word
        return word

    def _visible(self, completion: Any, typed: str) -> bool:
        name: str = completion.name
        if name.startswith("_") and not typed.startswith("_"):
            return False
        if completion.type == "module" and name in HIDDEN_MODULES:
            return False
        parent = completion.parent()
        where = parent.full_name if parent is not None else None
        if parent is None or parent.type != "module" or not where or where.split(".")[0] != "mc":
            return True
        # A module of mc: only its __all__; a private one (mc._errors, mc._client) offers nothing
        return name in self._public.get(where, frozenset())

    @staticmethod
    def _signature_text(name: Any) -> str | None:
        if name.type not in ("function", "class"):
            return None
        signatures = name.get_signatures()
        return signatures[0].to_string() if signatures else None


def first_paragraph(name: Any) -> str:
    """The first paragraph of a docstring, without the signature Jedi puts on top."""
    text: str = name.docstring(raw=True).strip()
    return text.split("\n\n", 1)[0].strip()
