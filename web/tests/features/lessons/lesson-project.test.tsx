// Scenarios of the lesson mode: the project of a lesson.
import { within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { setupLessons, toolbar } from "./lesson-setup.tsx";

describe("lesson project", () => {
  it.fails("the first visit of a lesson makes its project with the starter program", async () => {
    const { api, editor } = setupLessons({ path: "/ide?lesson=loops" });
    const bar = await toolbar();
    await within(bar).findByRole("button", { name: /Циклы/ });
    expect(editor.text).toBe("# loops");
    expect(api.calls.filter(([kind]) => kind === "create")).toEqual([["create", "Циклы"]]);
  });

  it.fails("a lesson without a starter program starts its project like a new one", async () => {
    const { api, editor } = setupLessons({ path: "/ide?lesson=first-steps" });
    const bar = await toolbar();
    await within(bar).findByRole("button", { name: /Первые шаги/ });
    expect(editor.text).toBe("start");
    expect(api.calls.filter(([kind]) => kind === "create")).toEqual([["create", "Первые шаги"]]);
  });
});
