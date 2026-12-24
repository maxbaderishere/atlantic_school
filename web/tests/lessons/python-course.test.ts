// @vitest-environment node
import { expect, it } from "vitest";

import { LOCALES } from "../../src/core/shared/locale.ts";
import { lessonsOf } from "../../src/features/lessons/catalog.ts";

const course = lessonsOf("python");

it.fails("lets a student choose a topic from basic expressions through functions", () => {
  expect(course.map(({ id }) => id)).toEqual(
    [
      "first-code variables reassign types arithmetic numbers camp",
      "comparisons if elif nested-if and or-not logic vault",
      "loops range counter while digits break nested debug",
      "strings slices text-tools fstrings",
      "lists list-tools comprehension pixels",
      "def functions scope return quarter",
    ].flatMap((group) => group.split(" ").map((topic) => `py-${topic}`)),
  );
});

it.fails("lets a student open any lesson and solve eight separate problems from their examples", () => {
  for (const lesson of course) {
    expect(lesson.projectLesson, lesson.id).toBeUndefined();
    expect(lesson.steps[0]?.kind, lesson.id).toBe("theory");
    const tasks = lesson.steps.filter((step) => step.kind === "task");
    expect(tasks, lesson.id).toHaveLength(9);
    for (const locale of LOCALES) {
      const answers = new Set<string>();
      for (const task of tasks.slice(0, 8)) {
        const name = `${lesson.id}/${task.id} (${locale})`;
        expect(task.check.type, name).toBe("commands");
        expect(task.hints[locale].length, name).toBeGreaterThanOrEqual(2);
        const body = task.body[locale];
        expect(body, name).toContain(locale === "ru" ? "**Дано**" : "**Dados**");
        expect(body, name).toContain(locale === "ru" ? "**Результат**" : "**Resultado**");
        const solution = task.hints[locale].at(-1)!;
        expect(solution, name).toContain("```python");
        expect(answers.has(solution), name).toBe(false);
        answers.add(solution);
      }
      const quiz = tasks.at(-1)!;
      expect(quiz.id, lesson.id).toBe("quiz");
      expect(quiz.check.type, lesson.id).toBe("none");
      for (const text of [quiz.body[locale], quiz.hints[locale].at(-1)!]) {
        expect(text.match(/^[1-6]\. /gm), lesson.id).toEqual(["1. ", "2. ", "3. ", "4. ", "5. ", "6. "]);
      }
    }
  }
});
