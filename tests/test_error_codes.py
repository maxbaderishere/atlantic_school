"""One list of error codes (app/core/errors.py) for the API, the plugin and the mc module."""

import ast
import re
from pathlib import Path
from typing import get_args

from app.core import exceptions
from app.core.errors import ERROR_CODES, ApiErrorCode, ClientErrorCode, PluginErrorCode
from app.core.exception_handlers import _CLIENT_ERROR_STATUS

ROOT = Path(__file__).resolve().parent.parent
PLUGIN_ERROR_CODES = ROOT / "plugin/mcide/src/main/java/dev/codingschool/mcide/protocol/ErrorCode.java"
CODE_ARGUMENT = re.compile(r"""\bcode\s*=\s*["']([a-z_]+)["']""")


def codes_in(paths: list[Path]) -> set[str]:
    """Every ``code="..."`` written in the files."""
    return {code for path in paths for code in CODE_ARGUMENT.findall(path.read_text(encoding="utf-8"))}


def dict_literal(module: str, name: str) -> dict:
    """The dict assigned to a name of a pylib/atlantic_school module, its keys and values as written."""
    tree = ast.parse((ROOT / "pylib" / "atlantic_school" / module).read_text(encoding="utf-8"))
    for node in tree.body:
        if not isinstance(node, (ast.Assign, ast.AnnAssign)):
            continue
        target = node.targets[0] if isinstance(node, ast.Assign) else node.target
        if isinstance(target, ast.Name) and target.id == name and isinstance(node.value, ast.Dict):
            return {
                ast.unparse(key): ast.literal_eval(value)
                if isinstance(value, ast.Constant)
                else ast.unparse(value)
                for key, value in zip(node.value.keys, node.value.values, strict=True)
                if key is not None
            }
    raise AssertionError(f"{name} is not a dict in {module}")


def strip_quotes(names: dict) -> set[str]:
    return {name.strip("'\"") for name in names}


def test_lists_do_not_overlap() -> None:
    lists = [set(get_args(PluginErrorCode)), set(get_args(ApiErrorCode)), set(get_args(ClientErrorCode))]
    assert sum(len(codes) for codes in lists) == len(ERROR_CODES)


def test_plugin_codes_match_the_java_enum() -> None:
    names = re.findall(
        r"^\s+([A-Z_]+)[,;]\s*$", PLUGIN_ERROR_CODES.read_text(encoding="utf-8"), flags=re.MULTILINE
    )
    assert {name.lower() for name in names} == set(get_args(PluginErrorCode))


def test_api_error_codes_are_listed() -> None:
    classes = [
        cls
        for cls in vars(exceptions).values()
        if isinstance(cls, type) and issubclass(cls, exceptions.AppError) and "code" in vars(cls)
    ]
    assert classes, "the AppError classes with a code"
    # QueueFullError answers like the plugin's own full queue: the same code
    assert {vars(cls)["code"] for cls in classes} <= set(get_args(ApiErrorCode)) | {"queue_full"}
    assert codes_in(sorted((ROOT / "app").rglob("*.py"))) <= ERROR_CODES


def test_codes_the_api_passes_on_are_the_plugins() -> None:
    assert set(_CLIENT_ERROR_STATUS) <= set(get_args(PluginErrorCode))


def test_mc_module_codes_are_listed() -> None:
    # Read, not imported: importing mc needs the browser's js module
    assert strip_quotes(dict_literal("_errors.py", "STUDENT_ERRORS")) <= ERROR_CODES
    assert set(dict_literal("_client.py", "_STATUS_CODES").values()) <= ERROR_CODES
    pylib_sources = sorted((ROOT / "pylib" / "atlantic_school").rglob("*.py"))
    assert codes_in(pylib_sources) <= ERROR_CODES
    checks = (ROOT / "pylib" / "atlantic_school" / "_checks.py").read_text(encoding="utf-8")
    assert set(re.findall(r'"(not_a_[a-z]+)"', checks)) <= ERROR_CODES


def test_codes_are_in_the_openapi_schema() -> None:
    from app.openapi_spec import spec

    schema = spec()
    code = schema["components"]["schemas"]["ErrorData"]["properties"]["code"]
    enum = next(option["enum"] for option in code["anyOf"] if "enum" in option)
    assert set(enum) == ERROR_CODES
    for operation in schema["paths"]["/api/execute"].values():
        assert {"4XX", "5XX"} <= set(operation["responses"])
