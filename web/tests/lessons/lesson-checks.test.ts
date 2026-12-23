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
import { LESSONS } from "../../src/features/lessons/catalog.ts";
import { openWorkspace } from "../core/constructor/harness.ts";
import { runLessons, SKIP, type Program, type ProgramRun, type World } from "./run-lessons.ts";

const SEEDS = [1, 2, 3, 4, 5, 6, 7];

const at = (block: string): World => ({ blocks: [[3, 0, -4, block]] });

/** What stands before the run; the other tasks start on an empty plot. */
const WORLDS: Readonly<Record<string, World>> = {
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
  "py-elif/nested": "a condition inside a condition",
  "py-debug/review": "a change of the code without a new building",
  "py-pixels/own": "a change of the code without a new building",
  "py-dicts/worth": "a change of the code without a new building",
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

/** The trunk is exactly \`height\` blocks, one lower than in the hint. */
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
  "py-vault/keys": [{ why: "the messages of the starter stay", code: vaultRoom }],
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
  "py-premiere/rule": [{ why: "the move is made with input()", code: inputGame + inputTurn }],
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
  return LESSONS.flatMap((lesson) => {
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
    const found = LESSONS.flatMap((lesson) =>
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

  const otherCases = Object.entries(OTHERS).flatMap(([id, others]) =>
    others.map((other, index) => ({ id, index, why: other.why })),
  );

  it.fails.each(otherCases)("$id: another right answer passes: $why", ({ id, index }) => {
    const task = TASKS.find((candidate) => candidate.id === id)!;
    for (const run of runs.get(id)!.others[index]!) {
      expect(run.error).toBeNull();
      expect(firstMissing(task.needs, run.commands)).toBeNull();
    }
  });

  it.fails.each(Object.keys(WRONG_WORLDS))("%s: the starter does not pass on another block", (id) => {
    const task = TASKS.find((candidate) => candidate.id === id)!;
    for (const run of runs.get(id)!.wrong) expect(passes(task, run)).toBe(false);
  });
});
