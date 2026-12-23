"""WorldService sends each command to the service of its area."""

import typing
from typing import Any

from pydantic import TypeAdapter

from app.core.schemas import CommandResult
from app.modules.auth.tokens import User
from app.modules.execution.schemas.commands import AnyCommand, WorldCommand
from app.modules.execution.schemas.commands.world import (
    BLOCK_COMMANDS,
    EFFECT_COMMANDS,
    ENTITY_COMMANDS,
    BaseWorldCommand,
)
from app.modules.execution.schemas.examples import load_command_examples
from app.modules.execution.services.world import WorldService
from app.modules.plots.service import Plot


class FakePlugin:
    async def request(
        self,
        action: str,
        args: dict[str, Any] | None = None,
        owner: str | None = None,
        player: str | None = None,
        plot: dict[str, Any] | None = None,
        timeout: float | None = None,
    ) -> dict[str, Any]:
        return {}


def test_every_world_command_has_exactly_one_route() -> None:
    commands = typing.get_args(typing.get_args(WorldCommand)[0])
    routes = WorldService(FakePlugin())._routes

    assert sorted(c.__name__ for c in routes) == sorted(c.__name__ for c in commands)
    assert len(commands) == len(set(commands))


async def test_commands_go_to_the_service_of_their_area() -> None:
    world = WorldService(FakePlugin())
    calls: list[tuple[str, str]] = []
    services = {id(s): s for s in world._routes.values()}
    assert len(services) == 3

    def record(area: str):
        async def execute(cmd: Any, caller: User, plot: Plot) -> CommandResult:
            calls.append((area, f"{cmd.type}.{cmd.name}"))
            return CommandResult(ok=True, data={})

        return execute

    for area, commands in (
        ("blocks", BLOCK_COMMANDS),
        ("entities", ENTITY_COMMANDS),
        ("effects", EFFECT_COMMANDS),
    ):
        service = world._routes[commands[0]]
        service.execute = record(area)

    adapter = TypeAdapter(AnyCommand)
    examples = load_command_examples()
    caller = User(id="1", nick="Steve", public_id="3b9d1f2a-5c7e-4a8b-b6d4-0e2f4a6c8d10")
    plot = Plot("plots", 1, 0)
    for example_id in ("world.place", "world.spawn_entity", "world.play_sound"):
        example = examples[example_id]
        assert "value" in example
        command = adapter.validate_python(example["value"])
        assert isinstance(command, BaseWorldCommand)
        await world.execute(command, caller, plot)

    assert calls == [
        ("blocks", "world.place"),
        ("entities", "world.spawn_entity"),
        ("effects", "world.play_sound"),
    ]
