"""The student's ``mc`` module outside the browser: ``js`` and ``pyodide`` are faked.

Checks the transport: the bearer token, renewing it with the refresh cookie on 401,
waiting on 429, and the error the student sees.
"""

import base64
import dataclasses
import json
import sys
import types
from collections.abc import Iterator
from typing import Any, ClassVar

import pytest


def access_token(student: str, issue: int = 1) -> str:
    """A token shaped like the API's JWT: ``sub`` names the student; the signature is not checked here."""
    claims = json.dumps({"sub": student, "iat": issue}).encode()
    return f"header.{base64.urlsafe_b64encode(claims).decode().rstrip('=')}.signature"


OLD_TOKEN = access_token("7")
NEW_TOKEN = access_token("7", issue=2)
"""The same student's next token."""


class FakeXhr:
    """A synchronous XMLHttpRequest answered from the test's script."""

    script: ClassVar[list[tuple[str, int, dict[str, Any], dict[str, str]]]] = []
    sent: ClassVar[list[dict[str, Any]]] = []

    def __init__(self) -> None:
        self.headers: dict[str, str] = {}
        self.status = 0
        self.responseText = ""
        self._response_headers: dict[str, str] = {}

    @classmethod
    def new(cls) -> FakeXhr:
        return cls()

    def open(self, method: str, url: str, is_async: bool) -> None:
        assert is_async is False, "the mc module must use synchronous requests"
        self.url = url

    def setRequestHeader(self, name: str, value: str) -> None:
        self.headers[name] = value

    def send(self, body: str | None = None) -> None:
        self.sent.append({"url": self.url, "headers": dict(self.headers), "body": body})
        url, status, payload, headers = self.script.pop(0)
        assert url == self.url, f"expected a request to {url}, got {self.url}"
        self.status = status
        self.responseText = json.dumps(payload)
        self._response_headers = headers

    def getResponseHeader(self, name: str) -> str | None:
        return self._response_headers.get(name)


@pytest.fixture
def mc(monkeypatch: pytest.MonkeyPatch) -> Iterator[types.ModuleType]:
    """The ``mc`` package imported against fake browser modules, with a fresh request script."""
    waits: list[float] = []
    js = types.ModuleType("js")
    js.XMLHttpRequest = FakeXhr  # type: ignore[attr-defined]
    js.Atomics = types.SimpleNamespace(wait=lambda state, index, value, ms: waits.append(ms))  # type: ignore[attr-defined]
    js.interruptState = object()  # type: ignore[attr-defined]
    js.mcToken = OLD_TOKEN  # type: ignore[attr-defined]
    pyodide_js = types.ModuleType("pyodide_js")
    pyodide_js.checkInterrupt = lambda: None  # type: ignore[attr-defined]
    pyodide = types.ModuleType("pyodide")
    ffi = types.ModuleType("pyodide.ffi")
    ffi.JsException = type("JsException", (Exception,), {})  # type: ignore[attr-defined]

    for name, module in {"js": js, "pyodide_js": pyodide_js, "pyodide": pyodide, "pyodide.ffi": ffi}.items():
        monkeypatch.setitem(sys.modules, name, module)
    for name in [
        n for n in sys.modules if n in ("mc", "atlantic_school") or n.startswith(("mc.", "atlantic_school."))
    ]:
        monkeypatch.delitem(sys.modules, name)

    FakeXhr.script = []
    FakeXhr.sent = []
    import atlantic_school as package

    package.waits = waits  # type: ignore[attr-defined]
    package.js = js  # type: ignore[attr-defined]
    yield package
    for name in [
        n for n in sys.modules if n in ("mc", "atlantic_school") or n.startswith(("mc.", "atlantic_school."))
    ]:
        del sys.modules[name]


def ok(data: dict[str, Any]) -> dict[str, Any]:
    return {"ok": True, "data": data, "error": None}


POSITION = {"x": 1.5, "y": 64.0, "z": -2.0, "yaw": 90.0, "pitch": 0.0}


def test_sends_the_command_with_the_access_token(mc: types.ModuleType) -> None:
    FakeXhr.script = [("/api/execute", 200, ok(POSITION), {})]

    assert mc.get_player_pos() == (1.5, 64.0, -2.0, 90.0, 0.0)
    request = FakeXhr.sent[0]
    assert request["headers"]["Authorization"] == f"Bearer {OLD_TOKEN}"
    assert json.loads(request["body"]) == {"type": "player", "name": "position", "args": {}}


def test_renews_an_expired_token_and_repeats_the_command(mc: types.ModuleType) -> None:
    FakeXhr.script = [
        ("/api/execute", 401, {"ok": False, "data": None, "error": "Access token has expired"}, {}),
        ("/api/auth/refresh", 200, {"access_token": NEW_TOKEN, "token_type": "bearer"}, {}),
        ("/api/execute", 200, ok({"changed": True}), {}),
    ]

    mc.place(0, 64, 0, "stone")

    assert FakeXhr.sent[2]["headers"]["Authorization"] == f"Bearer {NEW_TOKEN}"
    assert mc.js.mcToken == NEW_TOKEN


def test_a_signed_out_browser_gets_a_clear_error(mc: types.ModuleType) -> None:
    FakeXhr.script = [
        ("/api/execute", 401, {"ok": False, "data": None, "error": "Access token has expired"}, {}),
        ("/api/auth/refresh", 401, {"ok": False, "data": None, "error": "Signed out"}, {}),
    ]

    with pytest.raises(mc.errors.SignedOutError, match="sign in again"):
        mc.place(0, 64, 0, "stone")


@pytest.mark.xfail(strict=True, reason="E8")
@pytest.mark.parametrize(
    "answered",
    [access_token("8"), "not a token"],
    ids=["another student", "a token that names nobody"],
)
def test_a_program_never_goes_on_under_another_students_session(mc: types.ModuleType, answered: str) -> None:
    # another student signed in in a neighbouring tab: the refresh cookie is theirs now
    FakeXhr.script = [
        ("/api/execute", 401, {"ok": False, "data": None, "error": "Access token has expired"}, {}),
        ("/api/auth/refresh", 200, {"access_token": answered}, {}),
        ("/api/execute", 200, ok({"changed": True}), {}),
    ]

    with pytest.raises(mc.errors.SignedOutError, match="sign in again"):
        mc.place(0, 64, 0, "stone")

    assert [request["url"] for request in FakeXhr.sent] == ["/api/execute", "/api/auth/refresh"]
    assert mc.js.mcToken == OLD_TOKEN


def test_renews_only_once_per_call(mc: types.ModuleType) -> None:
    unauthorized = ("/api/execute", 401, {"ok": False, "data": None, "error": "Invalid access token"}, {})
    FakeXhr.script = [
        unauthorized,
        ("/api/auth/refresh", 200, {"access_token": NEW_TOKEN}, {}),
        unauthorized,
    ]

    with pytest.raises(mc.errors.SignedOutError, match="sign in again"):
        mc.place(0, 64, 0, "stone")


def test_waits_and_repeats_when_the_queue_is_full(mc: types.ModuleType) -> None:
    FakeXhr.script = [
        (
            "/api/execute",
            429,
            {"ok": False, "data": {"code": "queue_full"}, "error": "Too many"},
            {"Retry-After": "2"},
        ),
        ("/api/execute", 200, ok({"changed": 27, "volume": 27}), {}),
    ]

    mc.fill(0, 64, 0, 2, 66, 2, "glass")

    assert mc.waits == [2000]


def test_a_refused_command_raises_with_the_details(mc: types.ModuleType) -> None:
    FakeXhr.script = [
        (
            "/api/execute",
            422,
            {
                "ok": False,
                "error": "Invalid request",
                "data": {
                    "errors": [
                        {
                            "loc": ["body", "world", "place", "args", "x"],
                            "msg": "Input should be a valid integer",
                        }
                    ]
                },
            },
            {},
        )
    ]

    with pytest.raises(
        mc.errors.WrongValueError, match="Invalid request: x: Input should be a valid integer"
    ):
        mc.place(0, 64, 0, "stone")


def test_player_functions_take_no_nick(mc: types.ModuleType) -> None:
    FakeXhr.script = [
        ("/api/execute", 200, ok({"player": "Steve"}), {}),
        ("/api/execute", 200, ok({"player": "Steve"}), {}),
    ]

    mc.teleport(1.7, 64.2, -0.5)
    mc.message(42)

    assert json.loads(FakeXhr.sent[0]["body"])["args"] == {"x": 1, "y": 64, "z": -1}
    assert json.loads(FakeXhr.sent[1]["body"])["args"] == {"text": "42"}


def test_set_time_takes_names_and_ticks_and_reset_sends_none(mc: types.ModuleType) -> None:
    FakeXhr.script = [("/api/execute", 200, ok({"player": "Steve"}), {})] * 4

    mc.set_time("night")
    mc.set_time(30000.7)
    mc.set_time(-1000)
    mc.reset_time()

    assert [json.loads(sent["body"])["args"] for sent in FakeXhr.sent] == [
        {"time": 13000},
        {"time": 6000},
        {"time": 23000},
        {},
    ]


@pytest.mark.parametrize(
    ("time", "kind", "code"),
    [
        ("evening", "WrongValueError", "invalid_argument"),
        (None, "WrongTypeError", "not_a_number"),
    ],
)
def test_set_time_refuses_an_unknown_time_before_sending(
    mc: types.ModuleType,
    time: object,
    kind: str,
    code: str,
) -> None:
    with pytest.raises(getattr(mc.errors, kind)) as caught:
        mc.set_time(time)

    assert (caught.value.code, caught.value.field) == (code, "time")
    assert FakeXhr.sent == []


def test_set_weather_sends_the_weather_and_reset_sends_none(mc: types.ModuleType) -> None:
    FakeXhr.script = [("/api/execute", 200, ok({"player": "Steve"}), {})] * 2

    mc.set_weather("rain")
    mc.reset_weather()

    assert [json.loads(sent["body"])["args"] for sent in FakeXhr.sent] == [{"weather": "rain"}, {}]


def test_set_weather_refuses_thunder_before_sending(mc: types.ModuleType) -> None:
    with pytest.raises(mc.errors.WrongValueError) as caught:
        mc.set_weather("thunder")

    assert (caught.value.code, caught.value.field) == ("invalid_argument", "weather")
    assert FakeXhr.sent == []


def test_give_sends_the_item_and_a_whole_count(mc: types.ModuleType) -> None:
    FakeXhr.script = [("/api/execute", 200, ok({"player": "Steve", "dropped": 0}), {})] * 2

    mc.give("diamond")
    mc.give("bread", 7 / 2)

    assert [json.loads(sent["body"])["args"] for sent in FakeXhr.sent] == [
        {"item": "diamond", "count": 1},
        {"item": "bread", "count": 3},
    ]


@pytest.mark.parametrize(
    ("code", "kind"),
    [
        ("unknown_item", "UnknownItemError"),
        ("forbidden_item", "ForbiddenItemError"),
    ],
)
def test_give_raises_the_item_errors(mc: types.ModuleType, code: str, kind: str) -> None:
    FakeXhr.script = [("/api/execute", 400, {"ok": False, "error": "No", "data": {"code": code}}, {})]

    with pytest.raises(getattr(mc.errors, kind)) as caught:
        mc.give("command_block")

    assert caught.value.code == code
    assert isinstance(caught.value, mc.errors.WrongValueError)


def test_drop_item_sends_whole_coordinates_and_count(mc: types.ModuleType) -> None:
    FakeXhr.script = [("/api/execute", 200, ok({}), {})]

    mc.drop_item(1.5, 64, -0.5, "apple", 2.9)

    assert json.loads(FakeXhr.sent[0]["body"])["args"] == {
        "x": 1,
        "y": 64,
        "z": -1,
        "item": "apple",
        "count": 2,
    }


def test_clear_inventory_sends_the_item_and_returns_how_many_went(mc: types.ModuleType) -> None:
    FakeXhr.script = [
        ("/api/execute", 200, ok({"player": "Steve", "removed": 12}), {}),
        ("/api/execute", 200, ok({"player": "Steve", "removed": 3}), {}),
    ]

    assert mc.clear_inventory() == 12
    assert mc.clear_inventory("dirt") == 3
    assert [json.loads(sent["body"])["args"] for sent in FakeXhr.sent] == [{}, {"item": "dirt"}]


def test_spawn_particle_sends_whole_coordinates_and_the_spread(mc: types.ModuleType) -> None:
    FakeXhr.script = [("/api/execute", 200, ok({}), {})] * 2

    mc.spawn_particle(0.5, 64, -1.5, "heart")
    mc.spawn_particle(0, 64, 0, "flame", 20.9, 2)

    assert [json.loads(sent["body"])["args"] for sent in FakeXhr.sent] == [
        {"x": 0, "y": 64, "z": -2, "particle": "heart", "count": 1, "spread": 0.5},
        {"x": 0, "y": 64, "z": 0, "particle": "flame", "count": 20, "spread": 2},
    ]


def test_play_sound_sends_the_volume_and_pitch(mc: types.ModuleType) -> None:
    FakeXhr.script = [("/api/execute", 200, ok({}), {})]

    mc.play_sound(0, 64.7, 0, "block.note_block.harp", pitch=1.5)

    assert json.loads(FakeXhr.sent[0]["body"])["args"] == {
        "x": 0,
        "y": 64,
        "z": 0,
        "sound": "block.note_block.harp",
        "volume": 1,
        "pitch": 1.5,
    }


def test_get_inventory_sums_the_slots_by_short_id(mc: types.ModuleType) -> None:
    slots = [
        {"slot": 0, "item": "minecraft:diamond", "count": 5},
        {"slot": 7, "item": "minecraft:diamond", "count": 2},
        {"slot": 39, "item": "minecraft:iron_helmet", "count": 1},
    ]
    FakeXhr.script = [("/api/execute", 200, ok({"player": "Steve", "slots": slots}), {})]

    assert mc.get_inventory() == {"diamond": 7, "iron_helmet": 1}
    assert json.loads(FakeXhr.sent[0]["body"]) == {"type": "player", "name": "get_inventory", "args": {}}


def test_get_xp_returns_the_level_and_add_xp_sends_whole_levels(mc: types.ModuleType) -> None:
    FakeXhr.script = [
        ("/api/execute", 200, ok({"player": "Steve", "level": 7, "progress": 0.5, "total": 150}), {}),
        ("/api/execute", 200, ok({"player": "Steve", "level": 9}), {}),
    ]

    assert mc.get_xp() == 7
    mc.add_xp(2.9)
    assert json.loads(FakeXhr.sent[1]["body"]) == {"type": "player", "name": "add_xp", "args": {"levels": 2}}


def test_effect_sends_whole_seconds_and_level(mc: types.ModuleType) -> None:
    FakeXhr.script = [("/api/execute", 200, ok({}), {})]

    mc.effect("speed", 30.5)

    assert json.loads(FakeXhr.sent[0]["body"])["args"] == {"effect": "speed", "seconds": 30, "level": 1}


def test_clear_effects_sends_the_effect_and_returns_how_many_went(mc: types.ModuleType) -> None:
    FakeXhr.script = [
        ("/api/execute", 200, ok({"player": "Steve", "removed": 2}), {}),
        ("/api/execute", 200, ok({"player": "Steve", "removed": 1}), {}),
    ]

    assert mc.clear_effects() == 2
    assert mc.clear_effects("levitation") == 1
    assert [json.loads(sent["body"])["args"] for sent in FakeXhr.sent] == [{}, {"effect": "levitation"}]


def test_a_forbidden_effect_is_a_forbidden_effect_error(mc: types.ModuleType) -> None:
    FakeXhr.script = [
        (
            "/api/execute",
            400,
            {
                "ok": False,
                "error": "Effect 'bad_omen' cannot be given by code",
                "data": {"code": "forbidden_effect"},
            },
            {},
        )
    ]

    with pytest.raises(mc.errors.ForbiddenEffectError):
        mc.effect("bad_omen", 10)


def test_get_block_returns_the_short_id(mc: types.ModuleType) -> None:
    FakeXhr.script = [
        ("/api/execute", 200, ok({"block": "minecraft:grass_block"}), {}),
        ("/api/execute", 200, ok({"block": "othermod:ruby_block"}), {}),
    ]

    assert mc.get_block(0.9, 64, -0.1) == "grass_block"
    assert mc.get_block(0, 64, 0) == "othermod:ruby_block"
    assert json.loads(FakeXhr.sent[0]["body"])["args"] == {"x": 0, "y": 64, "z": -1}


def test_place_many_sends_one_request_with_whole_coordinates(mc: types.ModuleType) -> None:
    FakeXhr.script = [("/api/execute", 200, ok({"changed": 3, "count": 3}), {})]

    # Tuples and a generator are fine too: any list of [x, y, z, block]
    mc.place_many(((x + 0.5, 64, -0.5, "stone") for x in range(2)), mode="keep")

    assert len(FakeXhr.sent) == 1
    assert json.loads(FakeXhr.sent[0]["body"])["args"] == {
        "blocks": [[0, 64, -1, "stone"], [1, 64, -1, "stone"]],
        "mode": "keep",
    }


@pytest.mark.parametrize(
    ("blocks", "kind", "code", "message"),
    [
        ("stone", "WrongTypeError", "invalid_argument", "blocks must be a list"),
        (
            [[0, 64, 0, "stone"], 5],
            "WrongTypeError",
            "invalid_argument",
            "blocks[1] must be [x, y, z, block]",
        ),
        ([[0, 64, 0]], "WrongValueError", "invalid_argument", "blocks[0] must be [x, y, z, block]"),
        ([[0, "up", 0, "stone"]], "WrongTypeError", "not_a_number", "blocks[0] y must be a number"),
        ([[0, 64, 0, 1]], "WrongTypeError", "not_a_text", "blocks[0] block must be a text"),
    ],
)
def test_place_many_names_the_wrong_block_before_sending(
    mc: types.ModuleType,
    blocks: object,
    kind: str,
    code: str,
    message: str,
) -> None:
    with pytest.raises(getattr(mc.errors, kind)) as caught:
        mc.place_many(blocks)

    assert (caught.value.code, caught.value.field) == (code, "blocks")
    assert str(caught.value).startswith(message)
    assert FakeXhr.sent == []


def test_spawn_entity_returns_the_uuid_of_the_mob(mc: types.ModuleType) -> None:
    uuid = "0b4e7d1c-3f2a-4c5e-9a8b-1d2e3f4a5b6c"
    FakeXhr.script = [
        (
            "/api/execute",
            200,
            ok(
                {
                    "uuid": uuid,
                    "entity": "minecraft:pig",
                    "name": None,
                    "world": "world",
                    "x": 0.5,
                    "y": 64.0,
                    "z": 0.5,
                }
            ),
            {},
        )
    ]

    pig = mc.world.spawn_entity(0, 64, 0, "pig")

    assert pig == uuid
    assert pig.uuid == uuid
    assert isinstance(pig, mc.Entity)
    assert isinstance(pig, mc.Model)
    assert repr(pig) == f"Entity(uuid='{uuid}')"
    assert json.loads(FakeXhr.sent[0]["body"])["name"] == "spawn_entity"


def test_an_entity_is_its_uuid_and_cannot_be_changed(mc: types.ModuleType) -> None:
    uuid = "0b4e7d1c-3f2a-4c5e-9a8b-1d2e3f4a5b6c"
    pig = mc.Entity(uuid)

    assert {uuid: "pig"}[pig] == "pig"
    assert pig in {uuid}
    with pytest.raises(dataclasses.FrozenInstanceError):
        pig.uuid = "other"  # type: ignore[misc]
    assert pig.uuid == uuid


def test_an_entity_reports_its_position(mc: types.ModuleType) -> None:
    uuid = "0b4e7d1c-3f2a-4c5e-9a8b-1d2e3f4a5b6c"
    data = {"x": 1.5, "y": 64.0, "z": -2.5, "yaw": 90.0, "pitch": 10.0, "world": "world"}
    FakeXhr.script = [("/api/execute", 200, ok(data), {})]

    assert mc.Entity(uuid).position() == (1.5, 64.0, -2.5, 90.0, 10.0)
    assert json.loads(FakeXhr.sent[0]["body"]) == {
        "type": "world",
        "name": "entity_position",
        "args": {"uuid": uuid},
    }


def test_an_entity_teleports_to_whole_coordinates(mc: types.ModuleType) -> None:
    uuid = "0b4e7d1c-3f2a-4c5e-9a8b-1d2e3f4a5b6c"
    FakeXhr.script = [("/api/execute", 200, ok({}), {})]

    assert mc.Entity(uuid).teleport(5.7, 64, -2.5) is None
    assert json.loads(FakeXhr.sent[0]["body"]) == {
        "type": "world",
        "name": "entity_teleport",
        "args": {"uuid": uuid, "x": 5, "y": 64, "z": -3},
    }


def test_an_entity_is_named_and_the_name_is_removed(mc: types.ModuleType) -> None:
    uuid = "0b4e7d1c-3f2a-4c5e-9a8b-1d2e3f4a5b6c"
    FakeXhr.script = [
        ("/api/execute", 200, ok({"name": "Rex"}), {}),
        ("/api/execute", 200, ok({"name": None}), {}),
    ]

    assert mc.Entity(uuid).set_name("Rex") is None
    assert mc.Entity(uuid).set_name(None) is None
    assert [json.loads(sent["body"]) for sent in FakeXhr.sent] == [
        {"type": "world", "name": "entity_set_name", "args": {"uuid": uuid, "name": "Rex"}},
        {"type": "world", "name": "entity_set_name", "args": {"uuid": uuid, "name": None}},
    ]


def test_an_entity_glows_and_freezes_on_by_default(mc: types.ModuleType) -> None:
    uuid = "0b4e7d1c-3f2a-4c5e-9a8b-1d2e3f4a5b6c"
    FakeXhr.script = [("/api/execute", 200, ok({}), {})] * 4

    pig = mc.Entity(uuid)
    assert pig.glow() is None
    assert pig.glow(False) is None
    assert pig.freeze() is None
    assert pig.freeze(on=False) is None
    assert [json.loads(sent["body"]) for sent in FakeXhr.sent] == [
        {"type": "world", "name": "entity_glow", "args": {"uuid": uuid, "on": True}},
        {"type": "world", "name": "entity_glow", "args": {"uuid": uuid, "on": False}},
        {"type": "world", "name": "entity_freeze", "args": {"uuid": uuid, "on": True}},
        {"type": "world", "name": "entity_freeze", "args": {"uuid": uuid, "on": False}},
    ]


UUID = "0b4e7d1c-3f2a-4c5e-9a8b-1d2e3f4a5b6c"


def status(movement: str) -> tuple[str, int, dict[str, Any], dict[str, str]]:
    return ("/api/execute", 200, ok({"movement": movement}), {})


def test_an_entity_walks_without_waiting_by_default(mc: types.ModuleType) -> None:
    FakeXhr.script = [("/api/execute", 200, ok({}), {})]

    assert mc.Entity(UUID).move_to(5.9, 64, 5) is None
    assert [json.loads(sent["body"]) for sent in FakeXhr.sent] == [
        {"type": "world", "name": "entity_move_to", "args": {"uuid": UUID, "x": 5, "y": 64, "z": 5}}
    ]
    assert mc.waits == []


def test_an_entity_waits_until_it_arrives(mc: types.ModuleType) -> None:
    FakeXhr.script = [
        ("/api/execute", 200, ok({}), {}),
        status("walking"),
        status("walking"),
        status("arrived"),
    ]

    mc.Entity(UUID).move_to(5, 64, 5, wait=True)

    assert [json.loads(sent["body"])["name"] for sent in FakeXhr.sent] == [
        "entity_move_to",
        "entity_status",
        "entity_status",
        "entity_status",
    ]
    assert mc.waits == [500, 500, 500]


def test_an_entity_that_stops_being_tracked_ends_the_wait(mc: types.ModuleType) -> None:
    FakeXhr.script = [("/api/execute", 200, ok({}), {}), status("idle")]

    mc.Entity(UUID).move_to(5, 64, 5, wait=True)

    assert mc.waits == [500]


@pytest.mark.parametrize(("movement", "code"), [("stuck", "entity_stuck"), ("frozen", "entity_frozen")])
def test_an_entity_stopped_on_the_way_raises_no_path_error(
    mc: types.ModuleType, movement: str, code: str
) -> None:
    FakeXhr.script = [("/api/execute", 200, ok({}), {}), status(movement)]

    with pytest.raises(mc.errors.NoPathError) as error:
        mc.Entity(UUID).move_to(5, 64, 5, wait=True)

    assert error.value.code == code
    assert error.value.field is None


@pytest.mark.parametrize(
    "code", ["too_far", "target_blocked", "target_in_air", "cannot_walk", "entity_frozen"]
)
def test_each_reason_a_walk_is_refused_is_a_no_path_error_with_its_code(
    mc: types.ModuleType, code: str
) -> None:
    FakeXhr.script = [("/api/execute", 400, {"ok": False, "error": "Cannot go", "data": {"code": code}}, {})]

    with pytest.raises(mc.errors.NoPathError) as error:
        mc.Entity(UUID).move_to(5, 64, 5)

    assert error.value.code == code


def test_no_path_from_the_server_is_a_no_path_error(mc: types.ModuleType) -> None:
    FakeXhr.script = [
        ("/api/execute", 400, {"ok": False, "error": "No way", "data": {"code": "no_path"}}, {})
    ]

    with pytest.raises(mc.errors.NoPathError) as error:
        mc.Entity(UUID).move_to(5, 64, 5, wait=True)

    assert error.value.code == "no_path"
    assert mc.waits == []


def test_move_to_refuses_a_wrong_wait_before_sending(mc: types.ModuleType) -> None:
    with pytest.raises(mc.errors.WrongTypeError) as error:
        mc.Entity(UUID).move_to(5, 64, 5, wait="yes")

    assert error.value.field == "wait"
    assert FakeXhr.sent == []


def test_an_entity_is_removed(mc: types.ModuleType) -> None:
    FakeXhr.script = [("/api/execute", 200, ok({}), {})]

    assert mc.Entity(UUID).remove() is None
    assert [json.loads(sent["body"]) for sent in FakeXhr.sent] == [
        {"type": "world", "name": "entity_remove", "args": {"uuid": UUID}}
    ]


def test_an_entity_that_is_there_is_alive(mc: types.ModuleType) -> None:
    FakeXhr.script = [
        ("/api/execute", 200, ok({"x": 1.5, "y": 64.0, "z": -2.5, "yaw": 0.0, "pitch": 0.0}), {})
    ]

    assert mc.Entity(UUID).is_alive() is True
    assert [json.loads(sent["body"]) for sent in FakeXhr.sent] == [
        {"type": "world", "name": "entity_position", "args": {"uuid": UUID}}
    ]


def test_an_entity_that_is_gone_is_not_alive(mc: types.ModuleType) -> None:
    FakeXhr.script = [
        ("/api/execute", 404, {"ok": False, "error": "Gone", "data": {"code": "entity_gone"}}, {})
    ]

    assert mc.Entity(UUID).is_alive() is False


def test_is_alive_lets_other_errors_through(mc: types.ModuleType) -> None:
    FakeXhr.script = [
        ("/api/execute", 403, {"ok": False, "error": "Not yours", "data": {"code": "not_your_entity"}}, {})
    ]

    with pytest.raises(mc.errors.NotYourEntityError):
        mc.Entity(UUID).is_alive()


def test_entities_near_returns_the_entities_of_the_answer(mc: types.ModuleType) -> None:
    other = "1c2d3e4f-0000-4000-8000-000000000001"
    FakeXhr.script = [
        (
            "/api/execute",
            200,
            ok(
                {
                    "entities": [
                        {"uuid": UUID, "entity": "minecraft:pig", "x": 1.5, "y": 64.0, "z": 2.5},
                        {"uuid": other, "entity": "minecraft:cow", "x": 4.5, "y": 64.0, "z": 2.5},
                    ]
                }
            ),
            {},
        )
    ]

    found = mc.entities_near(1.9, 64, 2, radius=10.7, world="nether")

    assert found == [UUID, other]
    assert all(isinstance(entity, mc.Entity) for entity in found)
    assert [json.loads(sent["body"]) for sent in FakeXhr.sent] == [
        {
            "type": "world",
            "name": "entity_nearby",
            "args": {"x": 1, "y": 64, "z": 2, "radius": 10, "world": "nether"},
        }
    ]


def test_entities_near_looks_16_blocks_around_by_default(mc: types.ModuleType) -> None:
    FakeXhr.script = [("/api/execute", 200, ok({"entities": []}), {})]

    assert mc.entities_near(0, 64, 0) == []
    assert json.loads(FakeXhr.sent[0]["body"])["args"] == {"x": 0, "y": 64, "z": 0, "radius": 16}


def test_entities_near_refuses_a_wrong_radius_before_sending(mc: types.ModuleType) -> None:
    with pytest.raises(mc.errors.WrongTypeError):
        mc.entities_near(0, 64, 0, radius="far")
    assert FakeXhr.sent == []


@pytest.mark.parametrize("call", ["glow('yes')", "freeze(1)", "set_name(5)"])
def test_an_entity_refuses_a_wrong_type_before_sending(mc: types.ModuleType, call: str) -> None:
    pig = mc.Entity("0b4e7d1c-3f2a-4c5e-9a8b-1d2e3f4a5b6c")

    with pytest.raises(mc.errors.WrongTypeError) as error:
        eval(f"pig.{call}", {"pig": pig})

    assert error.value.field in {"on", "name"}
    assert FakeXhr.sent == []


@pytest.mark.parametrize(
    ("status", "body", "kind", "code", "field"),
    [
        (
            400,
            {"ok": False, "error": "Unknown block 'dirtt'", "data": {"code": "unknown_block"}},
            "UnknownBlockError",
            "unknown_block",
            None,
        ),
        (
            400,
            {"ok": False, "error": "Out of the world", "data": {"code": "out_of_world"}},
            "OutOfWorldError",
            "out_of_world",
            None,
        ),
        (
            400,
            {"ok": False, "error": "Not your plot", "data": {"code": "out_of_workspace"}},
            "OutOfWorldError",
            "out_of_workspace",
            None,
        ),
        (
            404,
            {"ok": False, "error": "Player 'Steve' is not online", "data": {"code": "player_not_found"}},
            "NotFoundError",
            "player_not_found",
            None,
        ),
        (
            403,
            {"ok": False, "error": "Not yours", "data": {"code": "not_your_entity"}},
            "NotYourEntityError",
            "not_your_entity",
            None,
        ),
        (
            404,
            {"ok": False, "error": "Gone", "data": {"code": "entity_gone"}},
            "EntityGoneError",
            "entity_gone",
            None,
        ),
        (400, {"ok": False, "error": "No way", "data": {"code": "no_path"}}, "NoPathError", "no_path", None),
        (
            422,
            {
                "ok": False,
                "error": "Invalid request",
                "data": {
                    "errors": [{"loc": ["body", "player", "message", "args", "text"], "msg": "too long"}]
                },
            },
            "WrongValueError",
            "invalid_argument",
            "text",
        ),
        (
            503,
            {"ok": False, "error": "Minecraft server is unavailable", "data": None},
            "ServerUnavailableError",
            "unavailable",
            None,
        ),
        (
            400,
            {"ok": False, "error": "Something new", "data": {"code": "brand_new_code"}},
            "MinecraftError",
            "brand_new_code",
            None,
        ),
    ],
)
def test_a_refused_command_raises_the_students_error_with_its_code_and_field(
    mc: types.ModuleType,
    status: int,
    body: dict[str, Any],
    kind: str,
    code: str,
    field: str | None,
) -> None:
    FakeXhr.script = [("/api/execute", status, body, {})]

    with pytest.raises(mc.errors.MinecraftError) as caught:
        mc.message("hi")

    assert type(caught.value).__name__ == kind
    assert type(caught.value).__module__ == "atlantic_school.errors"
    assert (caught.value.code, caught.value.field) == (code, field)
    # The internal error stays out of the student's traceback
    assert caught.value.__cause__ is None and caught.value.__suppress_context__


def test_every_code_has_a_students_error(mc: types.ModuleType) -> None:
    from atlantic_school._errors import STUDENT_ERRORS, MCError, to_student

    for code, kind in STUDENT_ERRORS.items():
        error = to_student(MCError("text", code=code, field="x"))
        assert type(error) is kind and isinstance(error, mc.errors.MinecraftError)
        assert (str(error), error.code, error.field) == ("text", code, "x")
    assert type(to_student(MCError("text"))) is mc.errors.MinecraftError
    assert "MCError" not in mc.__all__ and not hasattr(mc, "MCError")


def test_wrong_types_are_also_type_errors(mc: types.ModuleType) -> None:
    with pytest.raises(TypeError):
        mc.place("a", 64, 0, "stone")
    with pytest.raises(ValueError):
        mc.place(float("inf"), 64, 0, "stone")


def test_a_signed_out_browser_gets_the_signed_out_code(mc: types.ModuleType) -> None:
    FakeXhr.script = [
        ("/api/execute", 401, {"ok": False, "data": None, "error": "Access token has expired"}, {}),
        ("/api/auth/refresh", 401, {"ok": False, "data": None, "error": "Signed out"}, {}),
    ]

    with pytest.raises(mc.errors.SignedOutError) as caught:
        mc.teleport(0, 64, 0)

    assert caught.value.code == "signed_out"


@pytest.mark.parametrize(
    ("call", "field", "kind"),
    [
        (lambda mc: mc.place("abc", 64, 0, "stone"), "x", "WrongTypeError"),
        (lambda mc: mc.fill(0, 64, 0, 1, None, 1, "stone"), "y2", "WrongTypeError"),
        (lambda mc: mc.teleport(0, True, 0), "y", "WrongTypeError"),
        (lambda mc: mc.get_block(0, 64, float("nan")), "z", "WrongValueError"),
        (lambda mc: mc.wait("1"), "seconds", "WrongTypeError"),
    ],
)
def test_an_argument_that_is_not_a_number_is_refused_before_sending(
    mc: types.ModuleType,
    call: Any,
    field: str,
    kind: str,
) -> None:
    with pytest.raises(mc.errors.MinecraftError) as caught:
        call(mc)

    assert type(caught.value).__name__ == kind

    assert (caught.value.code, caught.value.field) == ("not_a_number", field)
    assert FakeXhr.sent == []


def test_a_block_that_is_not_a_text_is_refused_before_sending(mc: types.ModuleType) -> None:
    with pytest.raises(mc.errors.WrongTypeError) as caught:
        mc.place(0, 64, 0, 5)

    assert (caught.value.code, caught.value.field) == ("not_a_text", "block")
    assert FakeXhr.sent == []


def test_describe_reports_the_last_line_of_the_program(mc: types.ModuleType) -> None:
    from atlantic_school._report import describe

    source = "def build():\n    place(0, 64, 0, 7)\n\nbuild()\n"
    scope: dict[str, Any] = {}
    exec("from atlantic_school import *", scope)
    with pytest.raises(mc.errors.WrongTypeError) as caught:
        exec(compile(source, "main.py", "exec"), scope)

    assert describe(caught.value, "main.py") == {
        "type": "WrongTypeError",
        "message": "block must be a text, not int 7",
        "code": "not_a_text",
        "field": "block",
        "name": None,
        "line": 2,
    }


def test_describe_names_a_variable_that_has_no_value(mc: types.ModuleType) -> None:
    from atlantic_school._report import describe

    scope: dict[str, Any] = {}
    exec("from atlantic_school import *", scope)
    with pytest.raises(NameError) as caught:
        exec(compile("x = 1\nmessage(счёт)\n", "main.py", "exec"), scope)

    assert describe(caught.value, "main.py") | {"message": ""} == {
        "type": "NameError",
        "message": "",
        "code": None,
        "field": None,
        "name": "счёт",
        "line": 2,
    }


def test_every_client_error_code_of_the_api_has_a_students_error(mc: types.ModuleType) -> None:
    from atlantic_school import _checks
    from atlantic_school._errors import STUDENT_ERRORS

    from app.core.exception_handlers import _CLIENT_ERROR_STATUS

    missing = set(_CLIENT_ERROR_STATUS) - set(STUDENT_ERRORS)
    assert not missing, f"add to STUDENT_ERRORS in pylib/atlantic_school/_errors.py: {sorted(missing)}"
    assert {_checks.NOT_A_NUMBER, _checks.NOT_A_TEXT} <= set(STUDENT_ERRORS)


def test_an_old_project_still_imports_mc(mc: types.ModuleType) -> None:
    from atlantic_school._legacy import alias_mc

    alias_mc()
    scope: dict[str, Any] = {}
    exec("import mc\nfrom mc.world import place\nfrom mc._scripts import run_scripts", scope)

    assert scope["mc"] is mc
    assert scope["place"] is mc.place
    assert scope["run_scripts"] is sys.modules["atlantic_school._scripts"].run_scripts
    assert sys.modules["mc.world"] is sys.modules["atlantic_school.world"]


def test_the_world_package_keeps_the_short_names(mc: types.ModuleType) -> None:
    scope: dict[str, Any] = {}
    exec("from atlantic_school import *", scope)

    assert mc.world.blocks.place is mc.place
    assert mc.world.entities.Entity is mc.Entity
    assert mc.world.effects.play_sound is mc.world.play_sound
    assert {"place", "spawn_entity", "Entity", "play_sound", "message"} <= set(scope)
    assert "blocks" not in mc.__all__


def journal(mc: types.ModuleType) -> list[dict[str, Any]]:
    """The commands the package remembers as carried out."""
    return json.loads(mc._journal.dump())


def test_the_journal_keeps_the_carried_out_commands_in_order(mc: types.ModuleType) -> None:
    FakeXhr.script = [
        ("/api/execute", 200, ok({"changed": True}), {}),
        ("/api/execute", 400, {"ok": False, "error": "No", "data": {"code": "unknown_block"}}, {}),
        ("/api/execute", 200, ok({"player": "Steve"}), {}),
        ("/api/events", 200, ok({"events": [], "cursor": 1}), {}),
    ]

    mc.place(0, 64, 0, "stone")
    with pytest.raises(mc.errors.MinecraftError):
        mc.place(0, 64, 0, "ston")
    mc.message("done")
    mc._client.poll_events(None)

    assert [(c["type"], c["name"]) for c in journal(mc)] == [("world", "place"), ("player", "message")]
    assert journal(mc)[1]["args"] == {"text": "done"}


def test_a_cleared_journal_starts_empty(mc: types.ModuleType) -> None:
    mc._journal.record("player", "message", {"text": "old"})

    mc._journal.clear()

    assert journal(mc) == []


def test_the_journal_drops_the_oldest_commands_over_its_limit(
    mc: types.ModuleType,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(mc._journal, "_MAX_WEIGHT", 3)

    mc._journal.record("player", "message", {"text": "1"})
    mc._journal.record("player", "message", {"text": "2"})
    mc._journal.record("world", "place_many", {"blocks": [[0, 0, 0, "stone"], [1, 0, 0, "stone"]]})

    assert [c["name"] for c in journal(mc)] == ["message", "place_many"]
    assert journal(mc)[0]["args"] == {"text": "2"}
