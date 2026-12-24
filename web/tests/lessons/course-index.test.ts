import { describe, expect, it } from "vitest";

import { LESSONS } from "../../src/features/lessons/catalog.ts";
import { COURSE_INDEX } from "../../src/features/lessons/course-index.ts";

describe("the list of lessons for the account", () => {
  it("names the lessons of the catalog, in its order, with their steps", () => {
    expect(COURSE_INDEX).toEqual(
      LESSONS.map(({ id, order, language, title, steps }) => ({
        id,
        order,
        language,
        title,
        steps: steps.map((step) => ({ id: step.id, title: step.title })),
      })),
    );
  });
});
