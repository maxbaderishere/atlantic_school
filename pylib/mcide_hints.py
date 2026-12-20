"""Hints of the Python IDE from Jedi: completions, signatures and hovers that know types.

Runs in the IDE's language worker (web/src/core/worker/lang-worker.ts), in a Pyodide of its own,
and in pytest. Never in the worker that runs the student's code. Jedi only reads the code;
nothing of the student's runs here.

Positions are the editor's: lines and columns from 1. The worker runs ``import atlantic_school as mc`` before the
student's code, so each file is read with that line on top, and line numbers are shifted by one.

What the student does not need is left out: names starting with ``_`` (unless the typed word
does), and names an ``mc`` module imports for itself (``execute``, ``Literal``, ``Atomics``): only
the names in its ``__all__``, plus the submodules for the ``mc`` package, are offered. The private
modules of ``mc`` (``atlantic_school._errors`` with ``MCError``, ``atlantic_school._client``) offer nothing at all.
Service arguments of ``mc`` (``__service_params__`` of a module, such as ``world``) are not shown either.
"""

import importlib.util
from pathlib import Path
from typing import Any

import jedi
from jedi.api.environment import InterpreterEnvironment
from mcide_check import check, public_names, service_params

__all__ = ["Hints", "public_names"]

PRELUDE = "import atlantic_school as mc\n"
"""What the run worker executes before the student's code (py-worker.js PRELUDE)."""

PRELUDE_LINES = PRELUDE.count("\n")

MAX_COMPLETIONS = 300
"""More than this is never read; Monaco filters what it gets as the student types on."""

HIDDEN_MODULES = frozenset({"mcide_hints", "mcide_check"})
"""Modules on the worker's path that are not the student's business."""

Json = dict[str, Any]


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
        # atlantic_school is found where Python finds it: in Pyodide that is the cwd, which is "" on sys.path,
        # and Jedi skips such an entry; so its folder is given whole
        spec = importlib.util.find_spec("atlantic_school")
        locations = spec.submodule_search_locations if spec else None
        mc_parent = [str(Path(next(iter(locations))).parent)] if locations else []
        self._project = jedi.Project(path=str(self._dir), added_sys_path=mc_parent)
        self._environment = InterpreterEnvironment()
        self._public = public_names()
        self._service_params = service_params()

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
            parent = jedi_parent(completion)
            items.append(
                {
                    "name": completion.name,
                    "type": jedi_type(completion),
                    "full_name": student_name(completion.full_name),
                    "module": completion.module_name,
                    "parent": student_name(parent.full_name) if parent is not None else None,
                }
            )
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
        hidden = self._hidden_params(signature)
        shown = [index for index, param in enumerate(signature.params) if param.name not in hidden]
        parts = [signature.params[index].to_string() for index in shown]
        start = len(signature.name) + 1
        ranges = []
        for part in parts:
            ranges.append([start, start + len(part)])
            start += len(part) + 2
        label = f"{signature.name}({', '.join(parts)})"
        returns = signature.to_string().rpartition(") -> ")
        if returns[1]:
            label += f" -> {returns[2]}"
        active = shown.index(signature.index) if signature.index in shown else -1
        return {
            "label": label,
            "params": ranges,
            "active": active,
            "doc": first_paragraph(signature),
            "full_name": student_name(signature.full_name),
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
        if jedi_type(name) == "keyword":
            return None  # Python's own pages about keywords are long and in English
        return {
            "name": name.name,
            "type": jedi_type(name),
            "full_name": student_name(name.full_name),
            "signature": self._signature_text(name),
            "doc": first_paragraph(name),
        }

    def check(self, source: str, path: str) -> list[Json]:
        """Mistakes of the file found before a run (``mcide_check.check``); no Jedi needed.

        Args:
            source: Text of the file, as typed.
            path: Its name; not used, there for the same arguments as the other questions.
        """
        del path
        return check(source, self._public)

    def _script(self, source: str, path: str) -> jedi.Script:
        return jedi.Script(
            PRELUDE + source, path=str(self._dir / path), project=self._project, environment=self._environment
        )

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
        if jedi_type(completion) == "module" and name in HIDDEN_MODULES:
            return False
        parent = jedi_parent(completion)
        if (
            parent is not None
            and jedi_type(completion) == "param"
            and name.rstrip("=") in self._hidden_params(parent)
        ):
            return False
        where = parent.full_name if parent is not None else None
        if (
            parent is None
            or jedi_type(parent) != "module"
            or not where
            or where.split(".")[0] != "atlantic_school"
        ):
            return True
        # A module of the package: only its __all__; a private one (atlantic_school._errors,
        # atlantic_school._client) offers nothing. self._public is keyed by the student's name, mc.
        return name in self._public.get("mc" + where[len("atlantic_school") :], frozenset())

    def _hidden_params(self, function: Any) -> frozenset[str]:
        """Service arguments of a function of ``mc``, by the submodule it is in; none for the rest."""
        module = ".".join((student_name(function.full_name) or "").split(".")[:2])
        return self._service_params.get(module, frozenset())

    def _signature_text(self, name: Any) -> str | None:
        if jedi_type(name) not in ("function", "class"):
            return None
        signatures = name.get_signatures()
        if not signatures:
            return None
        text: str = signatures[0].to_string()
        hidden = self._hidden_params(name)
        for param in signatures[0].params:
            if param.name in hidden:
                text = text.replace(f", {param.to_string()}", "")
        return text


def jedi_type(name: Any) -> str:
    """Jedi's type of a name, or ``"unknown"`` when Jedi fails to infer it.

    Jedi's inference has bugs of its own: in Pyodide, ``Completion.type`` of an import
    whose parent is a compiled module raises ``AttributeError`` (``CompiledValue`` has no
    ``py__path__``). One such name must not take the whole menu down; the IDE shows an
    unknown type as a plain variable.
    """
    try:
        return str(name.type)
    except Exception:  # noqa: BLE001 - any bug inside Jedi's inference
        return "unknown"


def jedi_parent(name: Any) -> Any:
    """Jedi's parent of a name, or None when Jedi fails on it (``parent()`` reads the type too)."""
    try:
        return name.parent()
    except Exception:  # noqa: BLE001 - see jedi_type
        return None


def student_name(full_name: str | None) -> str | None:
    """``atlantic_school.world.place`` -> ``mc.world.place``: the student's name for the package."""
    if full_name is not None and (full_name == "atlantic_school" or full_name.startswith("atlantic_school.")):
        return "mc" + full_name[len("atlantic_school") :]
    return full_name


def first_paragraph(name: Any) -> str:
    """The first paragraph of a docstring, without the signature Jedi puts on top."""
    text: str = name.docstring(raw=True).strip()
    return text.split("\n\n", 1)[0].strip()
