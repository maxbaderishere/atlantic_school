import { expect, it } from "vitest";

import { fixtureLessons } from "./lesson-fixtures.ts";

it("the fixture lessons are read", () => {
  const lessons = fixtureLessons();
  expect(lessons.map((l) => l.id)).toEqual(["first-steps", "loops"]);
  const hello = lessons[0]?.steps.find((step) => step.id === "hello");
  expect(hello?.kind === "task" ? hello.hints.ru.length : 0).toBe(2);
});
