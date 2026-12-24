"""Try the condition exercises on both sides of the boundaries in their examples."""

import types

import pytest

from tests.test_pylib_client import mc
from tests.test_python_course import after

__all__ = ["mc"]


@pytest.mark.parametrize(
    ("lesson", "task", "cases"),
    [
        ("py-comparisons", "coins", {4: "False", 5: "True", 6: "False"}),
        ("py-if", "odd", {6: "LEFT", 7: "RIGHT"}),
        ("py-elif", "sign", {-2: "DOWN", 0: "SEA", 1: "UP"}),
        ("py-nested-if", "boat", {-1: "EMPTY", 0: "EMPTY", 1: "GO", 6: "GO", 7: "WAIT"}),
        ("py-or-not", "outside", {-5: "OUT", -4: "IN", 4: "IN", 5: "OUT"}),
        (
            "py-logic",
            "bridge",
            {
                0: "DANGER",
                1: "SAFE",
                4: "SAFE",
                5: "DANGER",
                6: "DANGER",
                7: "SAFE",
                10: "SAFE",
                11: "DANGER",
            },
        ),
        ("py-vault", "digits", {2: "ONE", 3: "ZERO", 5: "ONE", 10: "BOTH"}),
    ],
)
def test_chat_depends_on_the_entered_number(
    mc: types.ModuleType, lesson: str, task: str, cases: dict[int, str]
) -> None:
    for number, expected in cases.items():
        world = after(mc, lesson, task, typed=[str(number)])
        assert world.messages == [expected], number


@pytest.mark.parametrize("x", [2, 3, 7, 8])
def test_corridor_includes_both_ends(mc: types.ModuleType, x: int) -> None:
    world = after(mc, "py-and", "zone", typed=[str(x)])
    if x in (3, 7):
        assert world.blocks == {(x, 0, -5): "glowstone"}
    else:
        assert world.blocks == {(0, 0, -5): "red_wool"}


@pytest.mark.parametrize(
    ("left", "right", "expected"),
    [
        ("air", "air", "WAIT"),
        ("stone", "air", "WAIT"),
        ("glass", "stone", "WAIT"),
        ("glass", "glass", "SYNC"),
    ],
)
def test_matching_sensors_require_two_real_blocks(
    mc: types.ModuleType, left: str, right: str, expected: str
) -> None:
    world = after(mc, "py-and", "duo", blocks={(1, 0, -9): left, (5, 0, -9): right})
    assert world.messages == [expected]


@pytest.mark.parametrize(("block", "expected"), [("air", "AIR"), ("stone", "MISS"), ("diamond_block", "WIN")])
def test_gem_search_distinguishes_empty_and_wrong_cells(
    mc: types.ModuleType, block: str, expected: str
) -> None:
    assert after(mc, "py-nested-if", "gem", blocks={(4, 0, -7): block}).messages == [expected]


def test_tower_does_not_overwrite_an_occupied_base(mc: types.ModuleType) -> None:
    world = after(mc, "py-and", "space", blocks={(2, 0, -8): "glass"})
    assert world.messages == ["STOP"]
    assert world.blocks == {(2, 0, -8): "glass"}


@pytest.mark.parametrize("x", [-2, 2])
def test_either_sensor_can_turn_the_light_red(mc: types.ModuleType, x: int) -> None:
    world = after(mc, "py-or-not", "sensor", blocks={(x, 0, -4): "stone"})
    assert world.block(0, 0, -4) == "red_wool"


def test_a_present_valuable_silences_the_alarm(mc: types.ModuleType) -> None:
    world = after(mc, "py-vault", "alarm", blocks={(0, 0, -3): "gold_block"})
    assert world.block(1, 0, -3) == "lime_wool"
    assert world.messages == ["OK"]
