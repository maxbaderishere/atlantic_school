import { describe, expect, it } from "vitest";

import type { LessonRecord } from "../../../src/core/progress-api.ts";
import { courseList, currentLesson } from "../../../src/features/account/course-progress.ts";
import type { CourseEntry } from "../../../src/features/lessons/course-index.ts";

const named = (id: string) => ({ id, title: { ru: id, "pt-br": id } });

function lesson(id: string, order: number, language: CourseEntry["language"]): CourseEntry {
  return { id, order, language, title: { ru: id, "pt-br": id }, steps: [named("one"), named("two")] };
}

const lessons = [
  lesson("b1", 1, "blocks"),
  lesson("b2", 2, "blocks"),
  lesson("b3", 3, "blocks"),
  lesson("p1", 1, "python"),
  lesson("p2", 2, "python"),
];

function record(id: string, done: string[], day = 1): LessonRecord {
  return { lesson_id: id, done, hints: {}, project_id: null, updated_at: `2026-12-0${day}T10:00:00Z` };
}

const ALL = ["one", "two"];
const step = (...records: LessonRecord[]) => currentLesson({ lessons, records }, "ru")?.lesson.title;

describe("courseList", () => {
  it("tells done, started and new lessons apart and counts the done ones", () => {
    const [blocks, python] = courseList(
      { lessons, records: [record("b1", ALL), record("b2", ["one", "gone"]), record("gone", ALL)] },
      "ru",
    );
    expect(blocks!.lessons.map((item) => item.state)).toEqual(["done", "started", "new"]);
    expect(blocks!.lessons[1]).toMatchObject({ done: 1, total: 2, href: "/blocks?lesson=b2" });
    expect([blocks!.done, blocks!.total, python!.done, python!.total]).toEqual([1, 3, 0, 2]);
    expect(python!.lessons[0]!.href).toBe("/ide?lesson=p1");
  });
});

describe("currentLesson", () => {
  it("offers a newcomer the first lesson of McConstructor", () => {
    expect(currentLesson({ lessons, records: [] }, "ru")).toMatchObject({
      lesson: { title: "b1", state: "new" },
    });
  });

  it("goes on with the started lesson that was changed last", () => {
    expect(step(record("b2", ["one"], 2), record("p1", ["one"], 3), record("b3", ALL, 4))).toBe("p1");
  });

  it("offers the lesson after the one changed last, in the same course", () => {
    expect(step(record("p1", ALL, 3), record("b2", ALL, 2))).toBe("p2");
    expect(step(record("b2", ALL, 3))).toBe("b3");
    expect(step(record("b3", ALL, 3))).toBe("b1");
  });

  it("turns to the other course when one is done, and says nothing when both are", () => {
    const blocks = [record("b1", ALL), record("b2", ALL), record("b3", ALL, 2)];
    expect(step(...blocks)).toBe("p1");
    expect(
      currentLesson({ lessons, records: [...blocks, record("p1", ALL), record("p2", ALL)] }, "ru"),
    ).toBeNull();
  });
});
