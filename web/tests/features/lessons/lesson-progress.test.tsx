// Scenarios of the lesson mode: progress of the lessons and the collapsed panel.
import { fireEvent, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { lessonPanel, setupLessons } from "./lesson-setup.tsx";

describe("lesson progress", () => {
  it.fails("the panel shows the progress of the lesson and marks passed steps", async () => {
    setupLessons({ path: "/ide?lesson=first-steps" });
    const panel = await lessonPanel();
    const bar = within(panel).getByRole("progressbar", { name: "Прогресс урока «Первые шаги»" });
    expect(bar).toHaveAttribute("aria-valuenow", "0");
    expect(bar).toHaveAttribute("aria-valuemax", "3");
    expect(within(panel).queryAllByRole("img", { name: "Пройдено" })).toHaveLength(0);

    fireEvent.click(within(panel).getByText("Что такое программа"));
    fireEvent.click(await within(panel).findByRole("button", { name: "← Назад" }));

    await waitFor(() =>
      expect(
        within(panel).getByRole("progressbar", { name: "Прогресс урока «Первые шаги»" }),
      ).toHaveAttribute("aria-valuenow", "1"),
    );
    expect(within(panel).getAllByRole("img", { name: "Пройдено" })).toHaveLength(1);
  });
});
