"""The OpenAPI schema the front end generates its types from is the app's current one."""

from app import openapi_spec


def test_written_schema_is_up_to_date() -> None:
    written = openapi_spec.OUTPUT.read_text(encoding="utf-8")
    assert written == openapi_spec.render(), "the API changed: run `uv run python -m app.openapi_spec`"
