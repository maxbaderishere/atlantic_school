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
      };
    });
    const results = runLessons(programs);
    for (const plan of planned) {
      runs.set(plan.id, {
        answers: plan.answers.map((read) => read(results)),
        starter: plan.starter?.(results) ?? null,
        empty: plan.empty(results),
        previous: plan.previous?.(results) ?? null,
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
});
