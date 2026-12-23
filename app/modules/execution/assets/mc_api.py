"""What the student's ``mc`` module offers, for the IDE's hints: read from the module itself.

The server builds this manifest from ``pylib/atlantic_school`` when it starts (``app.modules.execution.assets.bundle``) and serves
it next to ``mc.zip``, so a new function of ``mc`` shows in the hints as soon as the server runs the
new module: nothing is generated or committed by hand.

The module is read with ``ast``, not imported: ``atlantic_school.utils`` needs ``js`` and ``pyodide_js``,
which exist only in Pyodide. Only names in a submodule's ``__all__`` are described, the same
names ``from atlantic_school import *`` gives the student. Docstrings give the texts the IDE falls back on
when ``web/src/core/ide/mc-docs.ts`` has none in the student's language.

Stdlib only: the front-end tests run it as a script to get the manifest::

    python app/modules/execution/assets/mc_api.py pylib/atlantic_school
"""

import ast
import json
import re
import sys
from dataclasses import asdict, dataclass, field
from pathlib import Path

SECTION = re.compile(r"^(Args|Arguments|Attributes|Returns|Yields|Raises|Example|Examples|Note|Notes):\s*$")
"""A Google-style docstring section header."""

ENTRY = re.compile(r"^(\*{0,2}[A-Za-z_]\w*)\s*(?:\([^)]*\))?:\s*(.*)$")
"""An item of the Args or Attributes section: ``name: text`` or ``name (type): text``."""

RST_LITERAL = re.compile(r"``([^`]+)``")


@dataclass
class Param:
    """One argument of a function or constructor."""

    name: str
    type: str
    default: str | None
    options: list[str] | None
    doc: str = ""


@dataclass
class Function:
    """A public function or method."""

    name: str
    module: str
    params: list[Param]
    returns: str
    doc: str = ""


@dataclass
class Attribute:
    """A field of a class."""

    name: str
    type: str
    doc: str = ""


@dataclass
class Class:
    """A public class: its constructor, attributes and methods."""

    name: str
    module: str
    bases: list[str]
    params: list[Param] = field(default_factory=list)
    attributes: list[Attribute] = field(default_factory=list)
    methods: list[Function] = field(default_factory=list)
    doc: str = ""


@dataclass
class Module:
    """A public submodule of ``mc``, or ``mc`` itself."""

    name: str
    doc: str
    service: bool = False
    """The module says ``__service__ = True``: the hints know it, the documentation leaves it out."""


@dataclass
class Manifest:
    """Everything the IDE's static hints know of ``mc``."""

    modules: list[Module]
    functions: list[Function]
    classes: list[Class]


@dataclass
class Docstring:
    """The parts of a Google-style docstring the IDE shows."""

    summary: str = ""
    args: dict[str, str] = field(default_factory=dict)
    attributes: dict[str, str] = field(default_factory=dict)


def markdown(text: str) -> str:
    """Docstring markup as markdown: ``code`` becomes `code`; lines of a paragraph are joined."""
    return " ".join(RST_LITERAL.sub(r"`\1`", text).split())


def parse_docstring(node: ast.AST) -> Docstring:
    """The first paragraph and the ``Args`` and ``Attributes`` items of a node's docstring."""
    text = (
        ast.get_docstring(node)
        if isinstance(node, (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef))
        else None
    )
    if not text:
        return Docstring()
    lines = text.splitlines()
    first_paragraph = []
    for line in lines:
        if not line.strip() or SECTION.match(line.strip()):
            break
        first_paragraph.append(line)
    doc = Docstring(summary=markdown(" ".join(first_paragraph)))
    section: dict[str, str] | None = None
    current: str | None = None
    for line in lines:
        header = SECTION.match(line.strip())
        if header and not line.startswith(" "):
            section = {"Args": doc.args, "Arguments": doc.args, "Attributes": doc.attributes}.get(
                header.group(1)
            )
            current = None
            continue
        if section is None or not line.strip():
            continue
        indent = len(line) - len(line.lstrip())
        entry = ENTRY.match(line.strip())
        if indent <= 4 and entry:
            name = entry.group(1).lstrip("*")
            section[name] = entry.group(2)
            current = name
        elif current is not None:
            section[current] += " " + line.strip()
    doc.args = {name: markdown(value) for name, value in doc.args.items()}
    doc.attributes = {name: markdown(value) for name, value in doc.attributes.items()}
    return doc


class Aliases:
    """Module-level type aliases of every submodule, such as ``PlaceMode = Literal[...]``."""

    def __init__(self) -> None:
        self._nodes: dict[str, ast.expr] = {}

    def collect(self, tree: ast.Module) -> None:
        """Remembers ``Name = <type expression>`` assignments of a module."""
        for node in tree.body:
            if (
                isinstance(node, ast.Assign)
                and len(node.targets) == 1
                and isinstance(node.targets[0], ast.Name)
                and isinstance(node.value, (ast.Subscript, ast.BinOp))
            ):
                self._nodes[node.targets[0].id] = node.value

    def expand(self, node: ast.expr | None) -> ast.expr | None:
        """Returns a copy of the annotation with every alias replaced by what it stands for."""
        if node is None:
            return None
        aliases = self._nodes

        class Expander(ast.NodeTransformer):
            def visit_Name(self, node: ast.Name) -> ast.expr:
                if node.id in aliases:
                    return self.visit(ast.parse(ast.unparse(aliases[node.id]), mode="eval").body)
                return node

        return Expander().visit(ast.parse(ast.unparse(node), mode="eval").body)

    def type_text(self, node: ast.expr | None) -> str:
        """The annotation as the student should read it; empty when there is none."""
        expanded = self.expand(node)
        return "" if expanded is None else ast.unparse(expanded)

    def options(self, node: ast.expr | None) -> list[str] | None:
        """Values of the ``Literal[...]`` in the annotation, if any."""
        expanded = self.expand(node)
        if expanded is None:
            return None
        for sub in ast.walk(expanded):
            if (
                isinstance(sub, ast.Subscript)
                and isinstance(sub.value, ast.Name)
                and sub.value.id == "Literal"
            ):
                items = sub.slice.elts if isinstance(sub.slice, ast.Tuple) else [sub.slice]
                return [
                    item.value
                    for item in items
                    if isinstance(item, ast.Constant) and isinstance(item.value, str)
                ]
        return None


def module_all(tree: ast.Module) -> list[str]:
    """The names in a module's ``__all__``, which every ``mc`` submodule defines."""
    for node in tree.body:
        if not isinstance(node, (ast.Assign, ast.AnnAssign)):
            continue
        target = node.targets[0] if isinstance(node, ast.Assign) else node.target
        if isinstance(target, ast.Name) and target.id == "__all__":
            if node.value is None:
                break
            return list(ast.literal_eval(node.value))
    raise ValueError("every mc submodule defines __all__")


def is_service(tree: ast.Module) -> bool:
    """Whether the module says ``__service__ = True``."""
    return any(
        isinstance(node, ast.Assign)
        and isinstance(node.targets[0], ast.Name)
        and node.targets[0].id == "__service__"
        and isinstance(node.value, ast.Constant)
        and node.value.value is True
        for node in tree.body
    )


def service_params(tree: ast.Module) -> list[str]:
    """Arguments in the module's ``__service_params__``: they work, but the student is not told of them."""
    for node in tree.body:
        if (
            isinstance(node, ast.Assign)
            and isinstance(node.targets[0], ast.Name)
            and node.targets[0].id == "__service_params__"
        ):
            return list(ast.literal_eval(node.value))
    return []


def init_order(mc_dir: Path) -> list[str]:
    """Submodules in the order ``mc/__init__.py`` (or a subpackage's ``__init__.py``) adds their ``__all__``."""
    tree = ast.parse((mc_dir / "__init__.py").read_text(encoding="utf-8"))
    order = []
    for node in tree.body:
        if (
            isinstance(node, ast.AugAssign)
            and isinstance(node.value, ast.Attribute)
            and isinstance(node.value.value, ast.Name)
        ):
            order.append(node.value.value.id)
    return order


def read_params(args: ast.arguments, aliases: Aliases, docs: dict[str, str], skip_self: bool) -> list[Param]:
    """The arguments of a function in order, with their defaults and texts."""
    positional = args.posonlyargs + args.args
    if skip_self:
        positional = positional[1:]
    defaults: list[ast.expr | None] = [None] * (len(positional) - len(args.defaults))
    defaults += args.defaults
    pairs = list(zip(positional, defaults, strict=True))
    pairs += list(zip(args.kwonlyargs, args.kw_defaults, strict=True))
    return [
        Param(
            arg.arg,
            aliases.type_text(arg.annotation),
            None if default is None else ast.unparse(default),
            aliases.options(arg.annotation),
            docs.get(arg.arg, ""),
        )
        for arg, default in pairs
    ]


def read_function(node: ast.FunctionDef, module: str, aliases: Aliases, method: bool = False) -> Function:
    """A function's signature and texts."""
    doc = parse_docstring(node)
    return Function(
        node.name,
        module,
        read_params(node.args, aliases, doc.args, skip_self=method),
        aliases.type_text(node.returns) or "None",
        doc.summary,
    )


def read_class(node: ast.ClassDef, module: str, aliases: Aliases) -> Class:
    """A class: NamedTuple fields or ``__init__`` arguments, attributes, public methods."""
    doc = parse_docstring(node)
    cls = Class(node.name, module, [ast.unparse(base) for base in node.bases], doc=doc.summary)
    for item in node.body:
        if isinstance(item, ast.AnnAssign) and isinstance(item.target, ast.Name):
            name = item.target.id
            type_text = aliases.type_text(item.annotation)
            text = doc.attributes.get(name, "")
            cls.params.append(
                Param(
                    name,
                    type_text,
                    None if item.value is None else ast.unparse(item.value),
                    aliases.options(item.annotation),
                    text,
                )
            )
            cls.attributes.append(Attribute(name, type_text, text))
        elif isinstance(item, ast.FunctionDef) and item.name == "__init__":
            init_doc = parse_docstring(item)
            cls.params = read_params(item.args, aliases, init_doc.args | doc.args, skip_self=True)
            types = {param.name: param.type for param in cls.params}
            for statement in ast.walk(item):
                if (
                    isinstance(statement, ast.Assign)
                    and isinstance(target := statement.targets[0], ast.Attribute)
                    and isinstance(target.value, ast.Name)
                    and target.value.id == "self"
                ):
                    cls.attributes.append(
                        Attribute(
                            target.attr, types.get(target.attr, ""), doc.attributes.get(target.attr, "")
                        )
                    )
        elif isinstance(item, ast.FunctionDef) and not item.name.startswith("_"):
            cls.methods.append(read_function(item, module, aliases, method=True))
    return cls


def parse(path: Path) -> ast.Module:
    """A module's syntax tree."""
    return ast.parse(path.read_text(encoding="utf-8"))


def read_module(manifest: Manifest, directory: Path, name: str, top: str, aliases: Aliases) -> None:
    """Adds the public functions and classes of submodule ``name`` of ``directory`` to the manifest.

    A submodule is ``<name>.py`` or a subpackage ``<name>/__init__.py``, whose own submodules are read
    in its ``init_order``. Everything is filed under ``top``, the submodule of ``mc`` it belongs to.
    """
    path = directory / f"{name}.py"
    if not path.is_file():
        for sub in init_order(directory / name):
            read_module(manifest, directory / name, sub, top, aliases)
        return
    tree = parse(path)
    definitions = {node.name: node for node in tree.body if isinstance(node, (ast.FunctionDef, ast.ClassDef))}
    for public in module_all(tree):
        node = definitions[public]
        if isinstance(node, ast.FunctionDef):
            manifest.functions.append(read_function(node, top, aliases))
        else:
            manifest.classes.append(read_class(node, top, aliases))


def build(package_dir: Path) -> Manifest:
    """Reads the package (``mc`` in the student's code): its submodules, public functions and classes in ``__all__`` order.

    Functions and classes of a subpackage (``world/blocks.py``) are filed under its top-level
    submodule (``world``): the hints know two levels, ``mc`` and ``mc.<submodule>``.

    Args:
        package_dir: The package folder, such as ``pylib/atlantic_school``.
    """
    aliases = Aliases()
    for path in sorted(package_dir.rglob("*.py")):
        if path.name == "__init__.py" or not path.stem.startswith("_"):
            aliases.collect(parse(path))

    manifest = Manifest(
        modules=[Module("mc", parse_docstring(parse(package_dir / "__init__.py")).summary)],
        functions=[],
        classes=[],
    )
    for module in init_order(package_dir):
        path = package_dir / f"{module}.py"
        tree = parse(path if path.is_file() else package_dir / module / "__init__.py")
        manifest.modules.append(Module(module, parse_docstring(tree).summary, is_service(tree)))
        read_module(manifest, package_dir, module, module, aliases)
        hidden = service_params(tree)
        for function in manifest.functions:
            if function.module == module:
                function.params = [param for param in function.params if param.name not in hidden]
    return manifest


def to_json(manifest: Manifest) -> str:
    """The manifest as the IDE reads it (``web/src/core/ide/mc-api.ts``)."""
    return json.dumps(asdict(manifest), ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    print(to_json(build(Path(sys.argv[1]))))
