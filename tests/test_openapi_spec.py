"""The OpenAPI schema the front end generates its types from is the app's current one."""

from app import openapi_spec


def test_written_schema_is_up_to_date() -> None:
    written = openapi_spec.OUTPUT.read_text(encoding="utf-8")
    assert written == openapi_spec.render(), "the API changed: run `uv run python -m app.openapi_spec`"


def test_every_discriminator_mapping_is_a_reference() -> None:
    def mappings(node: object) -> list[object]:
        if isinstance(node, dict):
            found = list(node["discriminator"].get("mapping", {}).values()) if "discriminator" in node else []
            return found + [m for value in node.values() for m in mappings(value)]
        if isinstance(node, list):
            return [m for value in node for m in mappings(value)]
        return []

    found = mappings(openapi_spec.spec())
    assert found, "the projects' data still has a mapping"
    assert all(isinstance(ref, str) and ref.startswith("#/") for ref in found)
