"""app/modules/execution/schemas/command_examples.json: every example is valid, every command has one."""

import typing

import pytest
from pydantic import TypeAdapter

from app.modules.execution.schemas.commands import AnyCommand, PlayerCommand, WorldCommand
from app.modules.execution.schemas.examples import load_command_examples

EXAMPLES = load_command_examples()
_adapter = TypeAdapter(AnyCommand)


def _all_commands() -> set[str]:
    """``type.name`` of every command model the API accepts."""
    names = set()
    for group in (WorldCommand, PlayerCommand):
        union = typing.get_args(group)[0]
        for model in typing.get_args(union):
            fields = model.model_fields
            names.add(
                f"{typing.get_args(fields['type'].annotation)[0]}.{typing.get_args(fields['name'].annotation)[0]}"
            )
    return names


@pytest.mark.parametrize("example_id", EXAMPLES)
def test_example_is_a_valid_command(example_id: str) -> None:
    example = EXAMPLES[example_id]
    assert "value" in example
    command = _adapter.validate_python(example["value"])

    assert example_id.startswith(f"{command.type}.{command.name}")
    assert example.get("summary")


def test_every_command_has_an_example() -> None:
    covered = {".".join(example_id.split(".")[:2]) for example_id in EXAMPLES}

    assert _all_commands() <= covered


async def test_swagger_shows_the_examples(client) -> None:
    schema = (await client.get("/openapi.json")).json()
    body = schema["paths"]["/api/execute"]["post"]["requestBody"]["content"]["application/json"]

    assert set(body["examples"]) == set(EXAMPLES)
