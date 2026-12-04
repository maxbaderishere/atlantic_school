"""Writes the API's OpenAPI schema for the front end, which generates its types from it.

Without a running server: the schema comes from the app's routes and Pydantic models.
``tests/test_openapi_spec.py`` fails while the written file is older than the code::

    uv run python -m app.openapi_spec
"""

import json
from pathlib import Path
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from fastapi import FastAPI

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "web" / "src" / "api" / "openapi.json"
"""Where the front end reads it (``web/``, the React front end)."""


def drop_inline_mappings(node: Any) -> Any:
    """Removes ``discriminator.mapping`` entries that are not references, in place.

    Pydantic writes a nested discriminated union (``AnyCommand``: ``type``, then ``name``) with
    whole schemas as mapping values; OpenAPI allows only references there, and tools that read
    the schema (``openapi-typescript``) fail on them. ``oneOf`` with ``propertyName`` still tells
    the variants apart.
    """
    if isinstance(node, dict):
        discriminator = node.get("discriminator")
        if isinstance(discriminator, dict) and isinstance(discriminator.get("mapping"), dict):
            mapping = {key: ref for key, ref in discriminator["mapping"].items() if isinstance(ref, str)}
            if mapping:
                discriminator["mapping"] = mapping
            else:
                del discriminator["mapping"]
        for value in node.values():
            drop_inline_mappings(value)
    elif isinstance(node, list):
        for value in node:
            drop_inline_mappings(value)
    return node


def install(app: "FastAPI") -> None:
    """Makes the app's ``/openapi.json`` (and Swagger) valid OpenAPI: see ``drop_inline_mappings``."""
    build = app.openapi

    def openapi() -> dict[str, Any]:
        if app.openapi_schema is None:
            app.openapi_schema = drop_inline_mappings(build())
        return app.openapi_schema

    app.openapi = openapi  # type: ignore[method-assign]


def spec() -> dict[str, Any]:
    """The app's OpenAPI schema."""
    from main import app  # noqa: PLC0415 (main imports the whole app: only when asked)

    return app.openapi()


def render() -> str:
    """The text of the file: stable key order, so a diff shows only what changed."""
    return json.dumps(spec(), ensure_ascii=False, indent=2, sort_keys=True) + "\n"


def main() -> None:
    """Writes the file."""
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(render(), encoding="utf-8", newline="\n")
    print(f"wrote {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
