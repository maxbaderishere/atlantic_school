import { describe, expect, it } from "vitest";

import { LessonError, readLesson, type LessonFolder } from "../../../src/core/lessons/format.ts";

type Draft = Omit<LessonFolder, "texts"> & { texts: Record<string, string> };

const text = (ru: string, ptBr: string): { ru: string; "pt-br": string } => ({ ru, "pt-br": ptBr });

function json(): Record<string, unknown> {
  return {
    format: "lesson",
    version: 1,
    id: "first-blocks",
    order: 1,
    language: "blocks",
    title: text("Первые блоки", "Primeiros blocos"),
    summary: text("Начало", "Começo"),
    steps: [
      { id: "intro", kind: "theory", title: text("Вступление", "Introdução") },
      { id: "tower", kind: "task", title: text("Башня", "Torre"), check: { type: "run-ok" } },
    ],
  };
}

function folder(change: (lesson: Draft, raw: Record<string, unknown>) => void = () => {}): Draft {
  const raw = json();
  const lesson: Draft = {
    folder: "first-blocks",
    json: raw,
    texts: {
      "intro.ru.md": "Привет!",
      "intro.pt-br.md": "Olá!",
      "tower.ru.md": "Башня ![t](images/tower.png)\n:::hint\nЦикл.\n:::",
      "tower.pt-br.md": "Torre ![t](images/tower.png)\n:::hint\nLaço.\n:::",
    },
    images: { "images/tower.png": "/assets/tower.png" },
    starter: { format: "mcconstructor", version: 1, workspace: {} },
  };
  change(lesson, raw);
  return lesson;
}

function steps(raw: Record<string, unknown>): Record<string, unknown>[] {
  return raw["steps"] as Record<string, unknown>[];
}

describe("readLesson", () => {
  it("reads a whole lesson", () => {
    const lesson = readLesson(folder());
    expect(lesson.id).toBe("first-blocks");
    expect(lesson.order).toBe(1);
    expect(lesson.language).toBe("blocks");
    expect(lesson.title.ru).toBe("Первые блоки");
    expect(lesson.steps).toHaveLength(2);
    expect(lesson.steps[0]).toMatchObject({
      kind: "theory",
      id: "intro",
      body: { ru: "Привет!", "pt-br": "Olá!" },
    });
    const task = lesson.steps[1];
    expect(task).toMatchObject({
      kind: "task",
      check: { type: "run-ok" },
      body: { ru: "Башня ![t](/assets/tower.png)" },
      hints: { ru: ["Цикл."], "pt-br": ["Laço."] },
    });
    expect(lesson.starter).toEqual({ format: "mcconstructor", version: 1, workspace: {} });
  });

  it("has no starter when there is no file", () => {
    expect(readLesson(folder((f) => delete f.starter)).starter).toBeNull();
  });

  const bad: [string, (f: Draft, raw: Record<string, unknown>) => void, RegExp][] = [
    ["wrong format", (_f, r) => (r["format"] = "course"), /lesson\.json.*format/],
    ["non-integer version", (_f, r) => (r["version"] = 1.5), /version must be an integer/],
    ["newer version", (_f, r) => (r["version"] = 2), /newer than this app reads/],
    ["version below 1", (_f, r) => (r["version"] = 0), /version 0/],
    ["unknown lesson field", (_f, r) => (r["titel"] = "x"), /unknown field "titel"/],
    ["unknown step field", (_f, r) => (steps(r)[0]!["titel"] = "x"), /unknown field "titel"/],
    ["bad id", (_f, r) => (r["id"] = "First"), /id must be/],
    ["id differs from the folder", (_f, r) => (r["id"] = "other"), /must equal the folder name/],
    ["no order", (_f, r) => delete r["order"], /order must be an integer/],
    ["order below 1", (_f, r) => (r["order"] = 0), /order must be an integer/],
    ["unknown language", (_f, r) => (r["language"] = "java"), /language must be one of/],
    ["title without a language", (_f, r) => (r["title"] = { ru: "x" }), /title\.pt-br/],
    ["empty summary", (_f, r) => (r["summary"] = text("", "x")), /summary\.ru/],
    ["title too long", (_f, r) => (r["title"] = text("x".repeat(57), "y")), /longer than 56/],
    ["no steps", (_f, r) => (r["steps"] = []), /steps must be a non-empty array/],
    ["bad step id", (_f, r) => (steps(r)[0]!["id"] = "A b"), /steps\[0\]\.id/],
    ["repeated step id", (_f, r) => (steps(r)[1]!["id"] = "intro"), /"intro" is repeated/],
    ["unknown kind", (_f, r) => (steps(r)[0]!["kind"] = "quiz"), /kind must be/],
    ["task without check", (_f, r) => delete steps(r)[1]!["check"], /check must be an object/],
    ["unknown check type", (_f, r) => (steps(r)[1]!["check"] = { type: "world" }), /check\.type/],
    ["check in theory", (_f, r) => (steps(r)[0]!["check"] = { type: "none" }), /unknown field "check"/],
    ["missing text", (f) => delete f.texts["intro.pt-br.md"], /intro\.pt-br\.md is missing/],
    ["extra text file", (f) => (f.texts["lost.ru.md"] = "x"), /lost\.ru\.md belongs to no step/],
    ["extra language file", (f) => (f.texts["intro.en.md"] = "x"), /intro\.en\.md belongs to no step/],
    ["hint in theory", (f) => (f.texts["intro.ru.md"] = "a\n:::hint\nb\n:::"), /intro\.ru\.md.*theory/],
    ["different hint counts", (f) => (f.texts["tower.pt-br.md"] = "Torre"), /different number of hints/],
    ["broken hint", (f) => (f.texts["tower.ru.md"] = ":::hint\nx"), /tower\.ru\.md.*not closed/],
    ["image outside images/", (f) => (f.texts["intro.ru.md"] = "![a](pic.png)"), /must be in images\//],
    [
      "reference image",
      (f) => (f.texts["intro.ru.md"] = "![a][t]\n\n[t]: images/tower.png"),
      /write images as !\[alt\]\(images\//,
    ],
    ["collapsed reference image", (f) => (f.texts["intro.ru.md"] = "![a][]"), /write images as/],
    ["shortcut reference image", (f) => (f.texts["intro.ru.md"] = "![a]"), /write images as/],
    [
      "image path in angle brackets",
      (f) => (f.texts["intro.ru.md"] = "![a](<images/tower.png>)"),
      /write images as/,
    ],
    ["missing image", (f) => (f.texts["intro.ru.md"] = "![a](images/none.png)"), /images\/none\.png/],
    [
      "starter of another format",
      (f) => (f.starter = { format: "python", version: 1 }),
      /starter\.json.*mcconstructor/,
    ],
    ["starter not an object", (f) => (f.starter = "x"), /starter\.json/],
  ];

  it.each(bad)("rejects %s", (_name, change, pattern) => {
    expect(() => readLesson(folder(change))).toThrow(pattern);
    expect(() => readLesson(folder(change))).toThrow(LessonError);
  });

  it("names the lesson in the error", () => {
    expect(() => readLesson(folder((f) => delete f.texts["intro.pt-br.md"]))).toThrow(
      'Lesson "first-blocks": intro.pt-br.md is missing',
    );
  });
});

describe("a task checked by commands", () => {
  const withNeeds = (needs: unknown, extra: object = {}) =>
    folder((_f, raw) => (steps(raw)[1]!["check"] = { type: "commands", needs, ...extra }));
  const own = text("Сделай.", "Faça.");

  it("reads every kind of requirement", () => {
    const needs = [
      {
        blocks: {
          block: "stone",
          in: [
            [0, 0, 0],
            [1, 0, 0, 1, 2, 0],
          ],
        },
      },
      { blocks: { in: [[0, 0, 0]], count: 0, max: 0 } },
      { put: { block: ["a", "b", "c", "d"], count: 2 }, text: own },
      { chat: { contains: ["1", ["2", "3"]], without: ["x"], max: 1 } },
      { sent: { command: ["world.play_sound", "player.play_sound"], count: 2 } },
      { sent: { command: "world.fill", args: { block: "air" } }, text: own },
    ];
    const task = readLesson(withNeeds(needs)).steps[1];
    expect(task).toMatchObject({ check: { type: "commands", needs } });
  });

  it.each<[string, unknown, RegExp]>([
    ["no needs", undefined, /needs must be a non-empty array/],
    ["empty needs", [], /needs must be a non-empty array/],
    ["no kind", [{ text: own }], /exactly one of/],
    ["two kinds", [{ chat: {}, put: { block: "stone" } }], /exactly one of/],
    ["unknown need field", [{ chat: {}, txt: own }], /unknown field "txt"/],
    ["unknown kind field", [{ chat: { conut: 1 } }], /unknown field "conut"/],
    ["cell of two numbers", [{ blocks: { in: [[0, 0]] } }], /blocks\.in/],
    ["cell of fractions", [{ blocks: { in: [[0, 0.5, 0]] } }], /blocks\.in/],
    ["max below count", [{ chat: { count: 2, max: 1 } }], /max is less than count/],
    ["max below the cells of in", [{ blocks: { in: [[0, 0, 0, 1, 0, 0]], max: 1 } }], /max is less than/],
    ["negative count", [{ chat: { count: -1 } }], /count must be an integer/],
    ["put without a block", [{ put: {} }], /put\.block/],
    ["four blocks without a text", [{ put: { block: ["a", "b", "c", "d"] } }], /needs a text/],
    ["args without a text", [{ sent: { command: "player.give", args: {} } }], /needs a text/],
    ["command without a phrase", [{ sent: { command: "world.fill" } }], /no ready phrase/],
    ["text in one language", [{ chat: {}, text: { ru: "x" } }], /text\.pt-br/],
    ["contains as a string", [{ chat: { contains: "1" } }], /chat\.contains/],
  ])("refuses %s, naming the lesson and the step", (_name, needs, problem) => {
    expect(() => readLesson(withNeeds(needs))).toThrow(problem);
    expect(() => readLesson(withNeeds(needs))).toThrow(/first-blocks.*steps\[1\]\.check/);
  });

  it("refuses an unknown field of the check", () => {
    expect(() => readLesson(withNeeds([{ chat: {} }], { need: 1 }))).toThrow(/unknown field "need"/);
  });
});
