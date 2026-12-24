// @vitest-environment node
// Every task checked by commands: its answer passes, the starter, the empty program and the answer
// of the task before it do not.

import { beforeAll, describe, expect, it } from "vitest";

import { readProject } from "../../src/core/constructor/project.ts";
import type { Lesson, TaskStep } from "../../src/core/lessons/format.ts";
import { firstMissing, type Need } from "../../src/core/lessons/needs.ts";
import { ENTRY_FILE } from "../../src/core/protocol.ts";
import { readPythonProject } from "../../src/core/python-project.ts";
import { LOCALES } from "../../src/core/shared/locale.ts";
import { ARCHIVED_PYTHON, LESSONS } from "../../src/features/lessons/catalog.ts";
import { openWorkspace } from "../core/constructor/harness.ts";
import { runLessons, SKIP, type Program, type ProgramRun, type World } from "./run-lessons.ts";

const SEEDS = [1, 2, 3, 4, 5, 6, 7];

const at = (block: string): World => ({ blocks: [[3, 0, -4, block]] });

/** What stands before the run; the other tasks start on an empty plot. */
const WORLDS: Readonly<Record<string, World>> = {
  "py-types/callsign": { typed: ["Fox"] },
  "py-types/depth": { typed: ["2.5"] },
  "py-types/ticket": { typed: ["07"] },
  "py-arithmetic/rail": { typed: ["8"] },
  "py-numbers/clock": { typed: ["137"] },
  "py-if/open": at("gold_block"),
  "py-logic/level": { level: 5 },
  "py-logic/both": { level: 5, ...at("gold_block") },
  "py-logic/either": { level: 5, ...at("diamond_block") },
  "py-elif/scan": at("iron_ore"),
  "py-elif/column": at("iron_ore"),
  "py-elif/nested": at("iron_ore"),
  "py-text-tools/color": at("red_wool"),
  "py-text-tools/concrete": at("red_wool"),
  "py-dicts/shop": { inventory: { emerald: 5 } },
};

/** The answer of the task before passes these too: what they ask is not seen in the commands. */
const PREVIOUS_PASSES: Readonly<Record<string, string>> = {
  "lantern/time": "a pause",
  "guard/trial": "a try with a friend",
  "tour/guest": "a try with a friend",
  "choice/try": "a try with a friend",
  "choice/three": "a condition inside a condition",
  "premiere/change": "a change of the code without a new building",
  "py-dicts/worth": "a change of the code without a new building",
  "py-premiere/rule": "the move of the game may be anything",
  "py-forest/kinds": "a change of the code without a new building",
  "py-guess/once": "a try with a friend",
  "py-guess/game": "a try with a friend",
  "py-premiere/prize": "a change of the code without a new building",
};

/** The starter of these passes: it is the answer of the lesson before. */
const STARTER_PASSES: Readonly<Record<string, string>> = {
  "premiere/fix": "a change of the code without a new building",
  "premiere/change": "a change of the code without a new building",
};

/** The only tasks a run without errors does, each because its starter already is the wanted program. */
const RUN_OK: Readonly<Record<string, string>> = {
  "beacon/once": "the student runs the ready lantern and watches it",
  "bridge/deck": "the student runs the ready loop and reads it",
  "gates/wall": "the student runs the ready wall with stone",
  "golden-key/setup": "the student runs the ready blank and compares the addresses",
  "rest/define": "moving the notes into a function changes no command",
  "rest/listen": "the student listens to the ready chain",
};

/** A program a student could write from the text of a task, other than the answer in its hint. */
interface Other {
  why: string;
  code: string;
  world?: World;
  seeds?: readonly number[];
}

const guessOnce = `
for x in range(1, 10):
    mc.place(x, -1, 6, "white_concrete")
mc.wait(3)
tile = int(mc.get_player_pos()[0])
secret = 5
if tile == secret:
    mc.message("Угадал!")
elif secret > tile:
    mc.message("Моё число больше")
else:
    mc.message("Моё число меньше")
`;

const vaultRoom = `
mc.fill(-12, 0, -16, -6, 3, -10, "deepslate_bricks", mode="hollow")
mc.fill(-9, 0, -10, -9, 1, -10, "iron_block")
mc.place(-9, 0, -13, "diamond_block")
left = mc.get_block(-12, 0, -4)
right = mc.get_block(-6, 0, -4)
mc.message(left)
mc.message(right)
left_ok = left == "gold_block"
right_ok = right == "emerald_block"
if left_ok and right_ok:
    mc.fill(-9, 0, -10, -9, 1, -10, "air")
    mc.message("Открыто!")
elif left_ok or right_ok:
    mc.message("Один ключ подходит")
else:
    mc.message("Закрыто")
`;

const counterScore = `
mc.fill(0, 0, -4, 9, 1, -4, "air")
mc.fill(0, 0, -4, 9, 0, -4, "stone")
mc.place(2, 0, -4, "gold_block")
mc.place(3, 0, -4, "gold_block")
mc.place(6, 0, -4, "diamond_block")
mc.place(8, 0, -4, "gold_block")

gold = 0
for x in range(10):
    if mc.get_block(x, 0, -4) == "gold_block":
        gold += 1
mc.message("Золота: " + str(gold))

score = 0
for x in range(10):
    block = mc.get_block(x, 0, -4)
    if block == "gold_block":
        score += 5
    elif block == "diamond_block":
        score += 10
mc.message("Очки: " + str(score))
`;

const worthNumber = `
mc.give("torch", 5)
mc.give("bread", 2)
prices = {"bread": 1, "torch": 2, "diamond": 10}
total = 0
for item, count in mc.get_inventory().items():
    total += prices.get(item, 0) * count
mc.message(total)
`;

/** The trunk is exactly `height` blocks, one lower than in the hint. */
const exactTrunks = `
import random

mc.fill(-21, 0, -41, 21, 9, -19, "air")
for i in range(15):
    x = random.randint(-20, 20)
    z = random.randint(-40, -20)
    height = random.randint(3, 6)
    crown = random.choice(["moss_block", "lime_wool", "orange_wool"])
    if random.random() < 0.1:
        crown = "gold_block"
    mc.fill(x - 1, height, z - 1, x + 1, height + 2, z + 1, crown)
    mc.fill(x, 0, z, x, height - 1, z, "oak_log")
`;

const inputGame = `
import random


def build_arena():
    mc.fill(0, -1, 0, 6, -1, 6, "white_concrete")
    mc.message("Я загадал число")
    mc.message("Угадай его")


build_arena()
secret = random.randint(1, 9)
`;

const inputTurn = `
guess = int(input("Число? "))
if guess == secret:
    mc.message("Угадал!")
elif guess < secret:
    mc.message("Больше")
else:
    mc.message("Меньше")
`;

const inputTurns = `
for n in range(3):
    guess = int(input("Число? "))
    if guess == secret:
        mc.message("Победа!")
        mc.give("diamond")
        break
    mc.message("Мимо")
else:
    mc.message("Проигрыш")
`;

/** Right programs that are not the hint's: by task. */
const OTHERS: Readonly<Record<string, readonly Other[]>> = {
  "py-reassign/swap": [
    {
      why: "use a temporary variable to swap the flags",
      code: 'a = "red_wool"\nb = "blue_wool"\ntmp = a\na = b\nb = tmp\nmc.place(-2, 0, -6, a)\nmc.place(2, 0, -6, b)',
    },
  ],
  "py-arithmetic/fence": [{ why: "add the four sides", code: "mc.message(8 + 5 + 8 + 5)" }],
  "py-comparisons/race": [{ why: "compare in reverse", code: "mc.message(15 > 12)" }],
  "py-nested-if/boat": [
    {
      why: "three branches with elif",
      code: 'n = int(input())\nif n <= 0:\n    mc.message("EMPTY")\nelif n <= 6:\n    mc.message("GO")\nelse:\n    mc.message("WAIT")',
    },
  ],
  "py-and/zone": [
    {
      why: "chained comparison",
      code: 'x = int(input())\nif 3 <= x <= 7:\n    mc.place(x, 0, -5, "glowstone")\nelse:\n    mc.place(0, 0, -5, "red_wool")',
    },
  ],
  "py-or-not/shelter": [
    {
      why: "membership instead of or",
      code: 'weather = "rain"\nmc.message("ROOF" if weather in ("rain", "snow") else "SKY")',
    },
  ],
  "py-digits/digit-sum": [
    {
      why: "a fixed number of iterations for a four-digit input",
      code: "n = 6038\ntotal = 0\nfor i in range(4):\n    total += n % 10\n    n //= 10\nmc.message(total)",
    },
  ],
  "py-slices/back": [
    {
      why: "prepend each stop",
      code: 'route = ""\nfor stop in "ABCDG":\n    route = stop + route\nmc.message(route)',
    },
  ],
  "py-def/echo": [
    {
      why: "call the function in a loop",
      code: 'def beep():\n    mc.message("~Ping~")\nfor i in range(3):\n    beep()',
    },
  ],
  "py-guess/once": [{ why: "one of the three messages the task asks for, nothing more", code: guessOnce }],
  "py-guess/game": [
    {
      why: "the number is guessed at the first try, so there is one message",
      code: `
import random

secret = random.randint(1, 9)
for n in range(5):
    mc.wait(4)
    if int(mc.get_player_pos()[0]) == secret:
        mc.message("Угадал!")
        break
    mc.message("Мимо")
`,
      world: { positions: [[3.5, 0, 6.5]] },
      seeds: [1],
    },
  ],
  "py-dicts/worth": [{ why: "the message is the total alone", code: worthNumber }],
  "py-vault/keys": [
    {
      why: "the Portuguese word sair has air in it",
      code: 'mc.fill(-12, 0, -16, -6, 3, -10, "deepslate_bricks", mode="hollow")\nleft = mc.get_block(-12, 0, -4)\nright = mc.get_block(-6, 0, -4)\nif left == "gold_block" and right == "emerald_block":\n    mc.message("Aberto! Pode entrar e sair")\nelse:\n    mc.message("Fechado")\n',
      world: {
        blocks: [
          [-12, 0, -4, "gold_block"],
          [-6, 0, -4, "emerald_block"],
        ],
      },
    },
    { why: "the messages of the starter stay", code: vaultRoom },
  ],
  "py-counter/score": [{ why: "the count of the task before stays", code: counterScore }],
  "py-fstrings/place": [
    {
      why: "the X is typed on a Russian keyboard layout",
      code: `
x, y, z, yaw, pitch = mc.get_player_pos()
mc.message(f"Я тут: Х = {x:.1f}, Z = {z:.1f}")
`,
    },
  ],
  "py-forest/kinds": [
    { why: "a trunk is as high as the task says", code: exactTrunks, seeds: [1, 2, 3, 31, 46, 97] },
  ],
  "py-types/glue": [
    {
      why: "the text before the number has no vowel: XP",
      code: 'mc.message("XP: " + str(mc.get_xp()))\n',
      world: { level: 7 },
    },
    {
      why: "the text before the number has no vowel: Lvl",
      code: 'mc.message("Lvl " + str(mc.get_xp()))\n',
      world: { level: 7 },
    },
  ],
  "py-premiere/rule": [
    {
      why: "the program answers with a building, not with a message",
      code: 'mc.fill(0, -1, 0, 6, -1, 6, "white_concrete")\nmc.message("Ты кладёшь блок")\nmc.message("Я строю из него дом")\nmc.wait(5)\nmaterial = mc.get_block(0, 0, 0)\nmc.fill(2, 0, 2, 4, 2, 4, material, mode="hollow")\n',
    },
    {
      why: "the answer is a tile under the player",
      code: 'mc.fill(0, -1, 0, 6, -1, 6, "white_concrete")\nmc.message("Ты кладёшь блок")\nmc.message("Я строю из него дом")\nmc.wait(5)\nx, y, z, yaw, pitch = mc.get_player_pos()\nmc.place(int(x), -1, int(z), "gold_block")\n',
    },
    { why: "the move is made with input()", code: inputGame + inputTurn },
  ],
  "py-premiere/prize": [{ why: "the moves are made with input()", code: inputGame + inputTurns }],
  "route/loop": [
    {
      why: "a road of two planks: the five repeats are only the example",
      code: `
mc.place(0, 0, 11, "stone")
mc.place(3, 0, 11, "red_wool")
mc.place(6, 0, 11, "lime_wool")
x = 1
for _ in range(2):
    mc.place(x, 0, 12, "oak_planks")
    x += 1
`,
    },
  ],
  "py-loops/stairs": [
    {
      why: "the stairs stand one row further than the tower",
      code: 'for i in range(6):\n    mc.place(i + 1, i, -5, "bricks")\n',
    },
  ],
  "py-errors/safe": [
    {
      why: "the row has no gap at the misspelt block",
      code: 'def safe_place(x, block):\n    try:\n        mc.place(x, 0, -12, block)\n        return True\n    except mc.errors.UnknownBlockError:\n        return False\n\n\nx = 0\nfor block in ["stone", "diamond_blok", "glass", "bricks"]:\n    if safe_place(x, block):\n        x += 1\nmc.message(x)\n',
    },
  ],
  "py-list-tools/order": [
    {
      why: "the row starts at X = 1",
      code: 'blocks = "stone glass tnt bricks".split()\nx = 1\nfor block in blocks:\n    mc.place(x, 0, -4, block)\n    x += 1\nmc.message(len(blocks))\n',
    },
  ],
  "py-list-tools/change": [
    {
      why: "the row starts at X = 1",
      code: 'blocks = "stone glass tnt bricks".split()\nif "tnt" in blocks:\n    blocks.remove("tnt")\nblocks.insert(0, "gold_block")\nblocks.append("glass")\nmc.fill(0, 0, -4, 9, 0, -4, "air")\nx = 1\nfor block in blocks:\n    mc.place(x, 0, -4, block)\n    x += 1\n',
    },
  ],
  "py-lists/pattern": [
    {
      why: "the row starts at X = 1",
      code: 'colors = ["red_wool", "yellow_wool", "lime_wool", "blue_wool"]\nfor i in range(12):\n    mc.place(i + 1, 0, -12, colors[i % 4])\n',
    },
  ],
  "py-range/lamps": [
    {
      why: "the lamps stand on posts",
      code: 'for x in range(0, 13, 3):\n    mc.place(x, 0, -4, "oak_log")\n    mc.place(x, 1, -4, "glowstone")\n',
    },
  ],
  "py-variables/material": [
    {
      why: "the tree is a stripped log",
      code: 'wood = "stripped_birch_log"\nmc.place(2, 0, -4, wood)\nmc.place(2, 1, -4, wood)\nmc.place(2, 2, -4, "glowstone")\n',
    },
    {
      why: "the tree is birch planks",
      code: 'wood = "birch_planks"\nmc.place(2, 0, -4, wood)\nmc.place(2, 1, -4, wood)\nmc.place(2, 2, -4, "glowstone")\n',
    },
  ],
  "py-break/safe": [
    {
      why: "a greeting before the road",
      code: 'mc.message("Строим дорогу")\nfor x in range(15):\n    if mc.get_block(x, -1, -4) == "magma_block":\n        mc.message("Дальше магма!")\n        break\n    if mc.get_block(x, -1, -4) != "glass":\n        mc.place(x, 0, -4, "torch")\nelse:\n    mc.message("Дорога безопасна")\n',
      world: {
        blocks: [
          [3, -1, -4, "glass"],
          [6, -1, -4, "glass"],
          [9, -1, -4, "magma_block"],
        ],
      },
    },
  ],
  "guard/trial": [
    {
      why: "the program also greets before the check",
      code: "mc.place(-3, 0, 4, 'gold_block')\nmc.place(-3, 1, 6, 'blue_wool')\nmc.message('Стража проснулась')\nif mc.get_block(-3, 0, 4) == 'gold_block':\n    mc.place(-3, 1, 6, 'glowstone')\n    mc.message('Добро пожаловать!')\nelse:\n    mc.message('Ищи жёлтый ключ')\n",
    },
  ],
  "coordinates-lesson-3/windows": [
    {
      why: "the windows are further from the entrance",
      code: "mc.fill(0, -1, 0, 4, -1, 4, 'oak_planks')\nmc.fill(0, 0, 0, 4, 3, 0, 'stone')\nmc.fill(0, 0, 4, 4, 3, 4, 'stone')\nmc.fill(0, 0, 1, 0, 3, 3, 'stone')\nmc.fill(4, 0, 1, 4, 3, 3, 'stone')\nmc.fill(0, 4, 0, 4, 4, 4, 'oak_planks')\nmc.fill(2, 0, 0, 2, 1, 0, 'air')\nmc.place(0, 1, 0, 'glass')\nmc.place(4, 1, 0, 'glass')\n",
    },
  ],
  "py-fstrings/bar": [
    {
      why: "the ten steps go from 0% to 90%",
      code: 'for step in range(10):\n    mc.message("[" + "#" * step + "." * (10 - step) + f"] {step * 10}%")\n    mc.wait(0.5)\n',
    },
  ],
  "py-planet/ring": [
    {
      why: "the planet stands since the run before, the program makes the ring alone",
      code: `
import math

blocks = []
for dx in range(-10, 11):
    for dz in range(-10, 11):
        if 8 <= math.sqrt(dx * dx + dz * dz) <= 10:
            blocks.append([dx, 12, -30 + dz, "gold_block"])
mc.place_many(blocks)
`,
    },
  ],
  "py-fstrings/clock": [
    {
      why: "the clock hours go from 0 to 22",
      code: 'for hour in range(0, 24, 2):\n    mc.set_time((hour - 6) % 24 * 1000)\n    mc.message(f"{hour:02}:00")\n    mc.wait(1)\nmc.reset_time()\n',
    },
  ],
  "py-functions/house": [
    {
      why: "the door is above the floor of the house",
      code: 'def house(x):\n    mc.fill(0, 0, -12, 4, 3, -8, "oak_planks", mode="hollow")\n    mc.fill(2, 1, -8, 2, 2, -8, "air")\n\n\nhouse(0)\n',
    },
    {
      why: "the door is off the middle of the wall",
      code: 'mc.fill(0, 0, -12, 4, 3, -8, "oak_planks", mode="hollow")\nmc.fill(1, 0, -8, 1, 1, -8, "air")\n',
    },
  ],
  "py-functions/village": [
    {
      why: "the doors are above the floor",
      code: 'mc.fill(0, 0, -12, 4, 3, -8, "oak_planks", mode="hollow")\nmc.fill(2, 1, -8, 2, 2, -8, "air")\nmc.fill(7, 0, -12, 11, 3, -8, "bricks", mode="hollow")\nmc.fill(9, 1, -8, 9, 2, -8, "air")\n',
    },
  ],
  "py-quarter/house": [
    {
      why: "the door is above the floor",
      code: 'mc.fill(0, 0, -27, 4, 3, -22, "bricks", mode="hollow")\nmc.fill(0, 4, -27, 4, 4, -22, "dark_oak_planks")\nmc.fill(2, 1, -22, 2, 2, -22, "air")\n',
    },
  ],
  "py-camp/hut": [
    {
      why: "the door is above the floor of the hut",
      code: 'x = -10\nz = -14\nmc.fill(x, -1, z, x + 6, -1, z + 6, "oak_planks")\nmc.fill(x, 0, z, x + 6, 3, z + 6, "spruce_planks", mode="hollow")\nmc.fill(x + 3, 1, z + 6, x + 3, 2, z + 6, "air")\n',
    },
  ],
  "py-modules/file": [
    {
      why: "the lamp moved is the taller one of the lesson about scope",
      code: 'def lamp(x):\n    mc.fill(x, 0, -4, x, 2, -4, "oak_log")\n    mc.place(x, 3, -4, "glowstone")\n\n\nfor x in (0, 4, 8):\n    lamp(x)\n',
    },
  ],
};

/** The starter of a task in another world, where it must not pass. */
const WRONG_WORLDS: Readonly<Record<string, readonly string[]>> = {
  "py-text-tools/color": ["red_concrete", "redstone_block"],
};

interface Task {
  id: string;
  lesson: Lesson;
  needs: readonly Need[];
  /** The task of the same lesson before this one that is checked by commands. */
  previous: Task | null;
}

function needsOf(step: TaskStep): readonly Need[] | null {
  return step.check.type === "commands" ? step.check.needs : null;
}

function checkedTasks(): Task[] {
  return [...LESSONS, ...ARCHIVED_PYTHON].flatMap((lesson) => {
    let previous: Task | null = null;
    return lesson.steps.flatMap((step) => {
      const needs = step.kind === "task" ? needsOf(step) : null;
      if (needs === null) return [];
      const task: Task = { id: `${lesson.id}/${step.id}`, lesson, needs, previous };
      previous = task;
      return [task];
    });
  });
}

/** The files in a hint: one program, or several that open with a comment such as "# street.py". */
function programsOf(hint: string): Record<string, string> {
  const programs = [...hint.replace(/\r\n/g, "\n").matchAll(/^```python\n([\s\S]*?)^```$/gm)].map(
    (match) => match[1]!,
  );
  if (programs.length === 1) return { [ENTRY_FILE]: programs[0]! };
  return Object.fromEntries(
    programs.map((program) => {
      const name = /^# (\w+\.py)\n/.exec(program)?.[1];
      if (name === undefined) throw new Error("each of several programs must open with its file name");
      return [name, program];
    }),
  );
}

/** The right programs of a task: the last hint in each language, or the answer for the blocks. */
function answersOf(lesson: Lesson, stepId: string): Program[] {
  const step = lesson.steps.find((candidate) => candidate.id === stepId) as TaskStep;
  const id = `${lesson.id}/${stepId}`;
  const world = WORLDS[id] ?? {};
  if (lesson.language === "blocks") return [{ answer: id, world }];
  return LOCALES.flatMap((locale) => {
    const files = programsOf(step.hints[locale].at(-1) ?? "");
    return SEEDS.map((seed) => ({ files, world, seed }));
  });
}

/** The project the student gets before the first run of the lesson; null for an empty one. */
function starterOf(lesson: Lesson, world: World): Program | null {
  if (lesson.projectLesson !== undefined) {
    const before = LESSONS.find(
      (other) => other.language === lesson.language && other.order === lesson.order - 1,
    )!;
    const last = before.steps.findLast((step) => step.kind === "task" && step.check.type !== "none")!;
    return { ...answersOf(before, last.id)[0]!, world };
  }
  if (lesson.starter === null) return null;
  if (lesson.language === "python") return { files: readPythonProject(lesson.starter), world };
  const opened = openWorkspace(readProject(lesson.starter).workspace);
  const files = { [ENTRY_FILE]: opened.program.code };
  opened.dispose();
  return { files, world };
}

const passes = (task: Task, run: ProgramRun): boolean =>
  run.error === null && firstMissing(task.needs, run.commands) === null;

const TASKS = checkedTasks();

describe("tasks done by any run without errors", () => {
  it("are these six and no others", () => {
    const found = [...LESSONS, ...ARCHIVED_PYTHON].flatMap((lesson) =>
      lesson.steps
        .filter((step) => step.kind === "task" && step.check.type === "run-ok")
        .map((step) => `${lesson.id}/${step.id}`),
    );
    expect(found.sort()).toEqual(Object.keys(RUN_OK).sort());
  });
});

describe.skipIf(SKIP)(`the checks of the lessons${SKIP ? ` (${SKIP})` : ""}`, () => {
  interface Runs {
    answers: ProgramRun[];
    starter: ProgramRun | null;
    empty: ProgramRun;
    previous: ProgramRun | null;
    others: ProgramRun[][];
    wrong: ProgramRun[];
  }
  const runs = new Map<string, Runs>();

  beforeAll(() => {
    const programs: Program[] = [];
    /** Adds a program and returns how to read its run. */
    const queue = (program: Program) => {
      const index = programs.push(program) - 1;
      return (results: ProgramRun[]) => results[index]!;
    };
    const planned = TASKS.map((task) => {
      const world = WORLDS[task.id] ?? {};
      const stepId = task.id.split("/")[1]!;
      const starter = starterOf(task.lesson, world);
      const previous = task.previous;
      return {
        id: task.id,
        answers: answersOf(task.lesson, stepId).map(queue),
        starter: starter && queue(starter),
        empty: queue({ files: { [ENTRY_FILE]: "" }, world }),
        previous: previous && queue({ ...answersOf(previous.lesson, previous.id.split("/")[1]!)[0]!, world }),
        others: (OTHERS[task.id] ?? []).map((other) =>
          (other.seeds ?? SEEDS).map((seed) =>
            queue({ files: { [ENTRY_FILE]: other.code }, world: other.world ?? world, seed }),
          ),
        ),
        wrong: (WRONG_WORLDS[task.id] ?? []).map((block) => queue(starterOf(task.lesson, at(block))!)),
      };
    });
    const results = runLessons(programs);
    for (const plan of planned) {
      runs.set(plan.id, {
        answers: plan.answers.map((read) => read(results)),
        starter: plan.starter?.(results) ?? null,
        empty: plan.empty(results),
        previous: plan.previous?.(results) ?? null,
        others: plan.others.map((reads) => reads.map((read) => read(results))),
        wrong: plan.wrong.map((read) => read(results)),
      });
    }
  }, 300_000);

  it.each(TASKS)("$id: the answer passes", (task) => {
    for (const run of runs.get(task.id)!.answers) {
      expect(run.error).toBeNull();
      expect(firstMissing(task.needs, run.commands)).toBeNull();
    }
  });

  it.each(TASKS)("$id: neither the starter nor an empty program passes", (task) => {
    const { starter, empty } = runs.get(task.id)!;
    expect(passes(task, empty), "the empty program").toBe(false);
    expect(starter !== null && passes(task, starter), "the starter").toBe(task.id in STARTER_PASSES);
  });

  it.each(TASKS)("$id: the answer of the task before does not pass", (task) => {
    const { previous } = runs.get(task.id)!;
    expect(previous !== null && passes(task, previous)).toBe(task.id in PREVIOUS_PASSES);
  });

  it.fails("a Python student cannot reuse the output of any earlier exercise in the lesson", () => {
    for (const task of TASKS) {
      if (task.lesson.language !== "python" || !LESSONS.includes(task.lesson)) continue;
      for (let earlier = task.previous; earlier !== null; earlier = earlier.previous) {
        for (const run of runs.get(earlier.id)!.answers) {
          expect(passes(task, run), `${earlier.id} also passes ${task.id}`).toBe(false);
        }
      }
    }
  });

  const otherCases = Object.entries(OTHERS).flatMap(([id, others]) =>
    others.map((other, index) => ({ id, index, why: other.why })),
  );

  it.each(otherCases)("$id: another right answer passes: $why", ({ id, index }) => {
    const task = TASKS.find((candidate) => candidate.id === id)!;
    for (const run of runs.get(id)!.others[index]!) {
      expect(run.error).toBeNull();
      expect(firstMissing(task.needs, run.commands)).toBeNull();
    }
  });

  it.each(Object.keys(WRONG_WORLDS))("%s: the starter does not pass on another block", (id) => {
    const task = TASKS.find((candidate) => candidate.id === id)!;
    for (const run of runs.get(id)!.wrong) expect(passes(task, run)).toBe(false);
  });
});
