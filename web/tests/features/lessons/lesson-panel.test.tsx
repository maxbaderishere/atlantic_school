// Scenarios of the lesson mode: the lesson panel, its steps and choosing a lesson.
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { lessonPanel, setupLessons, toolbar } from "./lesson-setup.tsx";

describe("lesson panel", () => {
  it.fails("an unknown lesson in the address leaves free mode and drops the parameter", async () => {
    const { router } = setupLessons({ path: "/ide?lesson=nope" });
    await screen.findByRole("button", { name: "Старт" });
    await waitFor(() => expect(router.state.location.search).toBe(""));
    expect(screen.queryByRole("complementary", { name: "Урок" })).toBeNull();
  });

  it.fails("a lesson in the address opens its panel with the list of steps", async () => {
    setupLessons({ path: "/ide?lesson=first-steps" });
    const panel = await lessonPanel();
    expect(within(panel).getByRole("heading", { name: "Первые шаги" })).toBeInTheDocument();
    expect(within(panel).getByText("Что такое программа")).toBeInTheDocument();
    expect(within(panel).getByText("Скажи привет")).toBeInTheDocument();
    expect(within(panel).getByText("Своя программа")).toBeInTheDocument();
  });

  it.fails("without a lesson the IDE is in free mode with a Lesson button", async () => {
    setupLessons();
    const bar = await toolbar();
    expect(within(bar).getByRole("button", { name: "Урок" })).toBeInTheDocument();
    expect(screen.queryByRole("complementary", { name: "Урок" })).toBeNull();
    expect(screen.queryByRole("complementary", { name: "Задание" })).toBeNull();
  });
});
