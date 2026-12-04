"""Writes the API's OpenAPI schema for the front end, which generates its types from it.

Without a running server: the schema comes from the app's routes and Pydantic models.
``tests/test_openapi_spec.py`` fails while the written file is older than the code::

    uv run python -m app.openapi_spec
"""

import json
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "web" / "src" / "api" / "openapi.json"
"""Where the front end reads it (``web/``, the React front end)."""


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
