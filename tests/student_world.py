"""A Minecraft world in memory for the programs of the Python course.

It answers the commands of the ``mc`` module as the server does, so a program that reads the world
(``get_block``, ``get_inventory``, ``get_player_pos``) runs as it would for a student, and a test can
look at what was built. Coordinates are those of the plot: the grass is at y = -1.
"""

import contextlib
import io
import itertools
import json
import random
import sys
import tempfile
import types
from collections.abc import Iterator, Sequence
from pathlib import Path
from typing import Any
from unittest import mock

MAX_COMMANDS = 300
"""Most commands of one run: every one is a request, and a child does not wait for minutes."""
MAX_FILL_BLOCKS = 32_768
PLOT = range(-64, 64)
WAIT_LIMIT_MS = 60_000
"""Longest total pause of one run."""
MISSPELT_BLOCKS = frozenset({"stome", "diamond_blok"})
"""Ids the lesson about errors gets wrong on purpose."""

type Cell = tuple[int, int, int]


class CommandRefused(Exception):
    """The server refuses a command; ``code`` is the one of the API."""

    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


class StudentWorld:
    """What a program of a student sees and changes.

    Args:
        blocks: Blocks put there by hand before the run.
        level: Experience level of the player.
        inventory: Items of the player.
        positions: Where the player stands each time the program asks; the last place repeats.
        typed: What the student types each time the program calls ``input``; the last answer repeats.
    """

    def __init__(
        self,
        blocks: dict[Cell, str] | None = None,
        level: int = 0,
        inventory: dict[str, int] | None = None,
        positions: Sequence[tuple[float, float, float]] = ((0.5, 0.0, 0.5),),
        typed: Sequence[str] = ("5",),
    ) -> None:
        self.blocks: dict[Cell, str] = dict(blocks or {})
        self.level = level
        self.inventory = dict(inventory or {})
        self._positions = itertools.chain(positions, itertools.repeat(positions[-1]))
        self._typed = itertools.chain(typed, itertools.repeat(typed[-1]))
        self.questions: list[str] = []
        self.commands: list[dict[str, Any]] = []
        self.messages: list[str] = []
        self.sounds: list[str] = []
        self.entities: dict[str, Cell] = {}
        self.printed = ""

    def block(self, x: int, y: int, z: int) -> str:
        """The id of a block: grass at y = -1, dirt below and air above unless something was built."""
        natural = "air" if y >= 0 else "grass_block" if y == -1 else "dirt"
        return self.blocks.get((x, y, z), natural)

    def height(self, x: int, z: int) -> int:
        """How many blocks stand on the grass in a row, from y = 0 up."""
        return next(y for y in itertools.count() if self.block(x, y, z) == "air")

    def count(self, block: str) -> int:
        """How many blocks of this kind were built or put."""
        return sum(1 for found in self.blocks.values() if found == block)

    def type_answer(self, prompt: object = "") -> str:
        """Stands in for ``input`` of the IDE."""
        self.questions.append(str(prompt))
        return next(self._typed)

    def answer(self, command: dict[str, Any]) -> dict[str, Any]:
        """Carry out one command and return its data.

        Raises:
            CommandRefused: The server would refuse it.
        """
        self.commands.append(command)
        assert len(self.commands) <= MAX_COMMANDS, "the program sends too many commands or never ends"
        handler = getattr(self, f"_{command['name']}", None)
        assert handler is not None, f"the world of the tests does not know {command['name']}"
        result: dict[str, Any] | None = handler(**command["args"])
        return result or {}

    def _put(self, x: int, y: int, z: int, block: str) -> None:
        if x not in PLOT or z not in PLOT or not -64 <= y < 128:
            raise CommandRefused("out_of_workspace")
        if block in MISSPELT_BLOCKS:
            raise CommandRefused("unknown_block")
        self.blocks[x, y, z] = block

    def _place(self, x: int, y: int, z: int, block: str) -> None:
        self._put(x, y, z, block)

    def _place_many(self, blocks: list[tuple[int, int, int, str]]) -> None:
        assert len(blocks) <= 4096
        for entry in blocks:
            self._put(*entry)

    def _fill(
        self, x1: int, y1: int, z1: int, x2: int, y2: int, z2: int, block: str, mode: str = "replace"
    ) -> None:
        sides = [range(min(pair), max(pair) + 1) for pair in ((x1, x2), (y1, y2), (z1, z2))]
        assert len(sides[0]) * len(sides[1]) * len(sides[2]) <= MAX_FILL_BLOCKS
        for cell in itertools.product(sides[0], sides[1], sides[2]):
            is_wall = any(value in (side[0], side[-1]) for value, side in zip(cell, sides, strict=True))
            if mode == "replace" or is_wall:
                self._put(*cell, block)
            elif mode == "hollow":
                self._put(*cell, "air")

    def _get_block(self, x: int, y: int, z: int) -> dict[str, Any]:
        return {"block": f"minecraft:{self.block(x, y, z)}"}

    def _position(self) -> dict[str, Any]:
        x, y, z = next(self._positions)
        return {"x": x, "y": y, "z": z, "yaw": 0.0, "pitch": 0.0}

    def _message(self, text: str) -> None:
        assert 0 < len(text) <= 256
        self.messages.append(text)

    def _get_xp(self) -> dict[str, Any]:
        return {"level": self.level}

    def _add_xp(self, levels: int) -> None:
        self.level = max(0, self.level + levels)

    def _give(self, item: str, count: int) -> None:
        assert 1 <= count <= 64
        self.inventory[item] = self.inventory.get(item, 0) + count

    def _get_inventory(self) -> dict[str, Any]:
        return {
            "slots": [{"item": f"minecraft:{item}", "count": count} for item, count in self.inventory.items()]
        }

    def _clear_inventory(self, item: str | None = None) -> dict[str, Any]:
        names = list(self.inventory) if item is None else [item]
        return {"removed": sum(self.inventory.pop(name, 0) for name in names)}

    def _play_sound(self, sound: str, **_: Any) -> None:
        self.sounds.append(sound)

    def _spawn_entity(self, x: int, y: int, z: int, entity: str, name: str = "") -> dict[str, Any]:
        uuid = f"{entity}-{len(self.entities)}"
        self.entities[uuid] = (x, y, z)
        return {"uuid": uuid}

    def _entity_move_to(self, uuid: str, x: int, y: int, z: int) -> None:
        self.entities[uuid] = (x, y, z)

    def _entity_status(self, uuid: str) -> dict[str, Any]:
        return {"movement": "arrived"}

    def _entity_remove(self, uuid: str) -> None:
        del self.entities[uuid]

    def _ignore(self, **_: Any) -> None:
        """Commands whose effect the tests do not look at."""

    _set_time = _set_weather = _teleport = _spawn_particle = _drop_item = _effect = _ignore
    _entity_glow = _entity_set_name = _entity_freeze = _ignore


def _request_class(world: StudentWorld) -> type:
    """An ``XMLHttpRequest`` answered by the world."""

    class WorldXhr:
        status = 200
        responseText = ""

        @classmethod
        def new(cls) -> WorldXhr:
            return cls()

        def open(self, method: str, url: str, is_async: bool) -> None:
            assert url == "/api/execute"

        def setRequestHeader(self, name: str, value: str) -> None:
            """The world trusts everyone."""

        def getResponseHeader(self, name: str) -> str | None:
            return None

        def send(self, body: str) -> None:
            try:
                payload = {"ok": True, "data": world.answer(json.loads(body)), "error": None}
            except CommandRefused as refusal:
                self.status = 400
                payload = {"ok": False, "data": {"code": refusal.code}, "error": refusal.code}
            self.responseText = json.dumps(payload)

    return WorldXhr


@contextlib.contextmanager
def _importable(files: dict[str, str]) -> Iterator[None]:
    """Let the program import the other files of its project, each run anew."""
    modules = [name.removesuffix(".py") for name in files]
    with tempfile.TemporaryDirectory() as folder:
        for name, code in files.items():
            (Path(folder) / name).write_text(code, encoding="utf-8")
        sys.path.insert(0, folder)
        try:
            yield
        finally:
            sys.path.remove(folder)
            for module in modules:
                sys.modules.pop(module, None)


def run_program(
    files: dict[str, str], package: types.ModuleType, world: StudentWorld | None = None, seed: int = 1
) -> StudentWorld:
    """Run a project as the IDE does.

    Args:
        files: File name -> code; ``main.py`` is run.
        package: The ``mc`` module (the fixture of ``test_pylib_client``).
        world: The world before the run; an empty plot when omitted.
        seed: Seed of ``random``, so a run can be repeated.

    Returns:
        The world after the run.
    """
    world = world or StudentWorld()
    client = sys.modules["atlantic_school._client"]
    client.XMLHttpRequest = _request_class(world)  # type: ignore[attr-defined]
    package.waits.clear()
    random.seed(seed)
    output = io.StringIO()
    others = {name: code for name, code in files.items() if name != "main.py"}
    with (
        _importable(others),
        contextlib.redirect_stdout(output),
        mock.patch("builtins.input", world.type_answer),
    ):
        exec(compile(files["main.py"], "main.py", "exec"), {"__name__": "__main__", "mc": package})
    assert sum(package.waits) <= WAIT_LIMIT_MS, "the program waits for too long"
    world.printed = output.getvalue()
    return world
