"""What a student of the Python course sees in the world after each kind of task.

The programs are the answers from the last hints. Each test puts the world into a state the task talks
about (a key on the stone, a level, a place to stand on), runs the answer and looks at the result.
"""

import re
import types
from typing import Any

import pytest

from app.core.config import PROJECT_ROOT
from tests.student_world import StudentWorld, run_program
from tests.test_pylib_client import mc
from tests.test_python_lessons import LESSONS_DIR, answer, python_lessons

__all__ = ["mc"]  # the fixture

COURSE_LESSONS = 36
KEY = (3, 0, -4)
"""Where the lessons ask to put a block by hand."""


def after(package: types.ModuleType, lesson: str, task: str, seed: int = 1, **before: Any) -> StudentWorld:
    """The world after the answer of a task; ``before`` describes it before the run."""
    folder = LESSONS_DIR / lesson
    if not folder.is_dir():
        folder = LESSONS_DIR / "archive" / lesson
    return run_program(answer(folder, task), package, StudentWorld(**before), seed)


def heights(world: StudentWorld, xs: range, z: int) -> list[int]:
    return [world.height(x, z) for x in xs]


def test_the_course_is_complete_and_the_programme_lists_it_in_order() -> None:
    lessons = [(lesson["order"], lesson["id"]) for _, lesson in python_lessons(include_archive=False)]
    assert [order for order, _ in lessons] == list(range(1, COURSE_LESSONS + 1))
    programme = (PROJECT_ROOT / "docs" / "python-course.md").read_text(encoding="utf-8")
    rows = re.findall(r"^\| (\d+) \|.*?`(py-[a-z-]+)`", programme, re.MULTILINE)
    assert [(int(order), name) for order, name in rows] == lessons


def test_numbers_the_bridge_has_nine_planks_and_bricks_are_shared_equally(mc: types.ModuleType) -> None:
    assert after(mc, "py-numbers", "bridge").count("oak_planks") == 9
    lantern = after(mc, "py-numbers", "middle")
    assert lantern.block(4, 1, -4) == "glowstone"
    towers = after(mc, "py-numbers", "share")
    assert [towers.height(x, -8) for x in (0, 3, 6)] == [6, 6, 6]
    assert towers.count("gold_block") == 2


def test_camp_has_a_floor_a_way_in_and_a_fire(mc: types.ModuleType) -> None:
    camp = after(mc, "py-camp", "fire")
    fire = next(cell for cell, block in camp.blocks.items() if block == "campfire")
    x, _, z = fire
    assert camp.block(x, -1, z - 5) == "oak_planks"
    assert all(camp.block(x, y, z - 3) == "air" for y in (0, 1)), "the entrance is open"
    assert camp.block(x, 2, z - 3) == "spruce_planks"


@pytest.mark.parametrize(("key", "is_open"), [("gold_block", True), ("stone", False), ("air", False)])
def test_guard_opens_the_gate_only_for_gold(mc: types.ModuleType, key: str, is_open: bool) -> None:
    world = after(mc, "py-if", "answer", blocks={KEY: key})
    assert (world.block(3, 0, -8) == "air") is is_open
    assert len(world.messages) == 1


@pytest.mark.parametrize(
    ("level", "key", "is_open"),
    [
        (5, "gold_block", True),
        (9, "diamond_block", True),
        (4, "gold_block", False),
        (5, "stone", False),
        (0, "diamond_block", False),
    ],
)
def test_lock_wants_a_level_and_one_of_two_keys(
    mc: types.ModuleType, level: int, key: str, is_open: bool
) -> None:
    world = after(mc, "py-logic", "either", blocks={KEY: key}, level=level)
    assert (world.block(3, 0, -8) == "air") is is_open


@pytest.mark.parametrize(
    ("ore", "points"), [("coal_ore", 1), ("iron_ore", 3), ("diamond_ore", 10), ("dirt", 0), ("air", 0)]
)
def test_ore_scanner_builds_a_column_of_points(mc: types.ModuleType, ore: str, points: int) -> None:
    world = after(mc, "py-elif", "nested", blocks={KEY: ore})
    assert world.height(6, -4) == points
    assert len(world.messages) == 1


@pytest.mark.parametrize(
    ("left", "right", "is_open"),
    [
        ("gold_block", "emerald_block", True),
        ("gold_block", "stone", False),
        ("emerald_block", "gold_block", False),
    ],
)
def test_vault_gives_the_prize_for_both_keys(
    mc: types.ModuleType, left: str, right: str, is_open: bool
) -> None:
    keys = {(-12, 0, -4): left, (-6, 0, -4): right}
    world = after(mc, "py-vault", "prize", blocks=keys)
    assert (world.block(-9, 0, -10) == "air") is is_open
    assert ("diamond" in world.inventory) is is_open


def test_types_level_is_glued_into_a_message(mc: types.ModuleType) -> None:
    assert after(mc, "py-types", "glue", level=7).messages[0].endswith("7")
    here = after(mc, "py-types", "here", positions=[(-2.53, 0.0, 6.2)])
    assert here.block(-3, -1, 6) == "gold_block"
    assert "-2.5" in here.messages[0]


@pytest.mark.parametrize("typed", ["4", "9"])
def test_types_tower_is_as_high_as_the_student_types(mc: types.ModuleType, typed: str) -> None:
    world = after(mc, "py-types", "ask", typed=[typed])
    assert len(world.questions) == 1
    assert world.height(3, -4) == int(typed)


@pytest.mark.parametrize(
    ("lesson", "step", "typed", "expected"),
    [
        ("py-types", "callsign", "Sky", ["MC-Sky"]),
        ("py-types", "ticket", "00", ["#00"]),
        ("py-types", "next", "12", ["13"]),
        ("py-types", "depth", "1.5", ["2.25"]),
        ("py-arithmetic", "rail", "2", ["5"]),
        ("py-numbers", "clock", "60", ["1", "0"]),
    ],
)
def test_alternative_console_examples(
    mc: types.ModuleType, lesson: str, step: str, typed: str, expected: list[str]
) -> None:
    for locale in ("ru", "pt-br"):
        program = answer(LESSONS_DIR / lesson, step, locale)
        world = run_program(program, mc, StudentWorld(typed=[typed]))
        assert len(world.questions) == 1
        assert world.messages == expected


def test_range_builds_lamps_a_countdown_and_a_pyramid(mc: types.ModuleType) -> None:
    lamps = after(mc, "py-range", "lamps")
    assert [x for x in range(14) if lamps.height(x, -4)] == [0, 3, 6, 9, 12]
    assert after(mc, "py-range", "countdown").messages[:5] == ["5", "4", "3", "2", "1"]
    assert heights(after(mc, "py-range", "pyramid"), range(9), -16) == [1, 2, 3, 4, 5, 4, 3, 2, 1]


def test_counter_counts_adds_up_and_finds_the_last(mc: types.ModuleType) -> None:
    assert after(mc, "py-counter", "count").messages[-1].endswith("3")
    assert after(mc, "py-counter", "score").messages[-1].endswith("25")
    last = after(mc, "py-counter", "last")
    assert last.block(8, 1, -4) == "glowstone"
    assert last.count("glowstone") == 1


def test_while_climbs_a_roof_doubles_and_splits_a_number(mc: types.ModuleType) -> None:
    assert after(mc, "py-while", "roof").block(0, 7, -4) == "gold_block"
    assert heights(after(mc, "py-while", "double"), range(0, 10, 2), -8) == [1, 2, 4, 8, 16]
    assert heights(after(mc, "py-while", "digits"), range(0, 8, 2), -12) == [2, 7, 4, 1]


def test_break_stops_at_magma_and_continue_skips_glass(mc: types.ModuleType) -> None:
    def torches(task: str) -> list[int]:
        world = after(mc, "py-break", task)
        return [x for x in range(15) if world.block(x, 0, -4) == "torch"]

    assert torches("stop") == list(range(9))
    assert torches("skip") == [0, 1, 2, 4, 5, 7, 8]
    assert torches("safe") == [0, 1, 2, 4, 5, 7, 8]


def test_nested_loops_make_a_chess_floor_and_a_times_table(mc: types.ModuleType) -> None:
    chess = after(mc, "py-nested", "chess")
    assert chess.count("white_concrete") == chess.count("black_concrete") == 32
    assert chess.block(0, -1, -12) != chess.block(1, -1, -12) != chess.block(1, -1, -11)
    table = after(mc, "py-nested", "table")
    assert table.height(2 * 3, -40 + 2 * 4) == 12


def test_debug_the_repaired_road_has_a_lamp_on_every_third_tile(mc: types.ModuleType) -> None:
    assert after(mc, "py-debug", "error").height(0, -4) == 4
    for task in ("trace", "review"):
        road = after(mc, "py-debug", task)
        assert [road.block(x, 0, -4) == "glowstone" for x in range(10)] == [x % 3 == 0 for x in range(10)]


def test_strings_become_walls(mc: types.ModuleType) -> None:
    vowels = after(mc, "py-strings", "vowels")
    assert [x for x in range(9) if vowels.block(x, 0, -4) == "gold_block"] == [1, 3, 6]  # mInEcrAft
    assert set(heights(after(mc, "py-strings", "wall"), range(9), -8)) == {2, 4}


def test_text_tools_read_a_colour_and_find_palindromes(mc: types.ModuleType) -> None:
    red = after(mc, "py-text-tools", "concrete", blocks={KEY: "red_wool"})
    assert red.block(5, 0, -4) == "red_concrete"
    stone = after(mc, "py-text-tools", "concrete", blocks={KEY: "stone"})
    assert stone.block(5, 0, -4) == "air"
    assert after(mc, "py-text-tools", "mirror").count("emerald_block") == 1


def test_f_strings_show_a_place_a_bar_and_a_clock(mc: types.ModuleType) -> None:
    assert "2.5" in after(mc, "py-fstrings", "place", positions=[(2.46, 0.0, 1.0)]).messages[0]
    assert after(mc, "py-fstrings", "bar").messages[-1] == "[##########] 100%"
    clock = after(mc, "py-fstrings", "clock").messages
    assert clock[0] == "06:00"
    assert "00:00" in clock


def test_cipher_hides_a_word_and_breaks_a_secret(mc: types.ModuleType) -> None:
    assert after(mc, "py-cipher", "shift").messages == ["KHOOR"]
    assert after(mc, "py-cipher", "circle").messages == ["CRPELH"]
    assert after(mc, "py-cipher", "crack").messages == ["3: CREEPER"]


def test_lists_colour_a_row_and_take_orders(mc: types.ModuleType) -> None:
    row = after(mc, "py-lists", "pattern")
    assert row.block(0, 0, -12) == row.block(4, 0, -12) != row.block(1, 0, -12)
    order = after(mc, "py-list-tools", "change")
    assert order.block(0, 0, -4) == "gold_block"
    assert order.count("tnt") == 0
    assert after(mc, "py-list-tools", "queue").height(0, -8) == 4


def test_comprehension_sorts_the_mountains_and_covers_a_field(mc: types.ModuleType) -> None:
    sorted_row = heights(after(mc, "py-comprehension", "sort"), range(5), -8)
    assert sorted_row == [1, 2, 4, 5, 7]
    assert heights(after(mc, "py-comprehension", "squares"), range(1, 6), -12) == [1, 4, 9, 16, 25]
    field = after(mc, "py-comprehension", "field")
    assert field.count("snow_block") == 256
    assert len(field.commands) == 1


def test_pixels_draw_the_face_the_right_way_up(mc: types.ModuleType) -> None:
    for task in ("creeper", "fast"):
        face = after(mc, "py-pixels", task)
        assert face.block(1, 5, -12) == face.block(6, 4, -12) == "black_wool", "the eyes"
        assert face.block(0, 7, -12) == "lime_wool"
    assert len(after(mc, "py-pixels", "fast").commands) == 1


def test_functions_answer_with_a_value(mc: types.ModuleType) -> None:
    tops = after(mc, "py-return", "top")
    assert [tops.height(x, -4) for x in (0, 3, 6)] == [6, 9, 4]  # towers of 5, 8 and 3 with a flag
    assert after(mc, "py-scope", "defaults").height(4, -4) == 7
    assert after(mc, "py-scope", "score").messages[-1].endswith("15")


def test_quarter_has_a_house_of_every_material(mc: types.ModuleType) -> None:
    quarter = after(mc, "py-quarter", "street")
    for wall in ("bricks", "oak_planks", "sandstone"):
        assert quarter.count(wall) > 20
    assert quarter.count("glowstone") >= 3


@pytest.mark.parametrize(("emeralds", "left"), [(5, 2), (3, 0), (2, 2)])
def test_shop_sells_a_diamond_for_three_emeralds(mc: types.ModuleType, emeralds: int, left: int) -> None:
    world = after(mc, "py-dicts", "shop", inventory={"emerald": emeralds})
    assert world.inventory.get("emerald", 0) == left
    assert world.inventory.get("diamond", 0) == (1 if emeralds >= 3 else 0)


def test_modules_build_from_a_file_of_the_student(mc: types.ModuleType) -> None:
    files = answer(LESSONS_DIR / "archive" / "py-modules", "palette")
    assert set(files) == {"main.py", "builder.py", "palette.py"}
    assert after(mc, "py-modules", "palette").count("glowstone") == 3


def test_errors_do_not_stop_the_building(mc: types.ModuleType) -> None:
    assert after(mc, "py-errors", "block").block(0, 0, -4) == "stone"
    assert heights(after(mc, "py-errors", "number"), range(3), -8) == [3, 0, 5]
    assert after(mc, "py-errors", "safe").messages[-1].endswith("3")


def test_guide_visits_every_stop_and_leaves(mc: types.ModuleType) -> None:
    tour = after(mc, "py-guide", "stops")
    walks = [command for command in tour.commands if command["name"] == "entity_move_to"]
    assert len(walks) == 3
    assert tour.entities == {}


def test_forest_differs_from_run_to_run(mc: types.ModuleType) -> None:
    first, second = (after(mc, "py-forest", "kinds", seed=seed).blocks for seed in (1, 2))
    assert first != second


def test_guessing_game_can_be_won_and_lost(mc: types.ModuleType) -> None:
    steps = [(n + 0.5, 0.0, 6.5) for n in range(1, 10)]
    won = [after(mc, "py-guess", "game", seed=s, positions=steps).inventory for s in range(12)]
    assert {"diamond": 1} in won
    assert {} in won


def test_planet_is_round_and_hollow(mc: types.ModuleType) -> None:
    planet = after(mc, "py-planet", "ring")
    assert planet.block(0, 12, -30) == "air", "the middle is empty"
    assert planet.block(6, 12, -30) == planet.block(-6, 12, -30) == planet.block(0, 18, -30) != "air"
    assert planet.block(9, 12, -30) == "gold_block"
    assert len(planet.commands) <= 3


def test_final_game_can_be_won_and_lost(mc: types.ModuleType) -> None:
    around = [(x + 0.5, 0.0, z + 0.5) for x, z in ((3, 3), (0, 0), (5, 1), (2, 6), (6, 4))]
    games = [after(mc, "py-premiere", "prize", seed=s, positions=around).inventory for s in range(60)]
    assert {"diamond": 3} in games
    assert {} in games
