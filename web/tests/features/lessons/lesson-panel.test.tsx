// Scenarios of the lesson mode: the lesson panel, its steps and choosing a lesson.
import { within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { lessonPanel, setupLessons } from "./lesson-setup.tsx";

describe("lesson panel", () => {
  it.fails("a lesson in the address opens its panel with the list of steps", async () => {
    setupLessons({ path: "/ide?lesson=first-steps" });
    const panel = await lessonPanel();
    expect(within(panel).getByRole("heading", { name: "Первые шаги" })).toBeInTheDocument();
    expect(within(panel).getByText("Что такое программа")).toBeInTheDocument();
    expect(within(panel).getByText("Скажи привет")).toBeInTheDocument();
    expect(within(panel).getByText("Своя программа")).toBeInTheDocument();
  });
});
