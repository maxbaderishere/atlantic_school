// Scenarios of the lesson mode: progress of the lessons and the collapsed panel.
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { lessonPanel, openPicker, savedStorage, setupLessons, toolbar } from "./lesson-setup.tsx";

describe("lesson progress", () => {
  it("the panel shows the progress of the lesson and marks passed steps", async () => {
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

  it("a passed lesson is marked in the list of lessons", async () => {
    setupLessons({ path: "/ide?lesson=loops" });
    const panel = await lessonPanel();
    fireEvent.click(within(panel).getByText("Что такое цикл"));
    fireEvent.click(await within(panel).findByRole("button", { name: "← Назад" }));

    await within(panel).findByText("Урок пройден!");

    const dialog = await openPicker();
    expect(within(dialog).getByRole("progressbar", { name: "Прогресс урока «Циклы»" })).toHaveAttribute(
      "aria-valuenow",
      "1",
    );
    expect(within(dialog).getByRole("progressbar", { name: "Прогресс урока «Первые шаги»" })).toHaveAttribute(
      "aria-valuenow",
      "0",
    );
    expect(within(dialog).getAllByText("Пройден")).toHaveLength(1);
  });

  it("progress survives a reload", async () => {
    const first = setupLessons({ path: "/ide?lesson=loops" });
    const panel = await lessonPanel();
    fireEvent.click(within(panel).getByText("Что такое цикл"));
    fireEvent.click(await within(panel).findByRole("button", { name: "← Назад" }));

    const saved = savedStorage();
    first.unmount();
    setupLessons({ path: "/ide?lesson=loops", storage: saved });

    const panel2 = await lessonPanel();
    await within(panel2).findByText("Урок пройден!");
  });

  it("each student has a progress of his own", async () => {
    const first = setupLessons({ path: "/ide?lesson=loops" });
    const panel = await lessonPanel();
    fireEvent.click(within(panel).getByText("Что такое цикл"));
    fireEvent.click(await within(panel).findByRole("button", { name: "← Назад" }));

    const saved = savedStorage();
    first.unmount();
    setupLessons({
      path: "/ide?lesson=loops",
      storage: saved,
      session: {
        accessToken: "token-2",
        user: { id: "user-2", username: "lena", mc_nick: "Alex", role: "student" },
      },
    });

    const panel2 = await lessonPanel();
    expect(
      await within(panel2).findByRole("progressbar", { name: "Прогресс урока «Циклы»" }),
    ).toHaveAttribute("aria-valuenow", "0");
    expect(within(panel2).queryByText("Урок пройден!")).toBeNull();
  });

  it.fails("the toolbar frees the entire lesson column and restores the same task and code", async () => {
    const { editor, router } = setupLessons({ path: "/ide?lesson=first-steps" });
    const panel = within(await lessonPanel());
    const bar = within(await toolbar());
    fireEvent.click(panel.getByText("Скажи привет"));
    await panel.findByRole("heading", { name: "Скажи привет" });
    act(() => editor.type("print(42)"));
    const canvas = screen.getByText("editor");
    fireEvent.click(bar.getByRole("button", { name: "Свернуть урок", expanded: true }));
    expect(screen.queryByRole("complementary", { name: "Урок" })).toBeNull();
    expect(screen.queryByRole("separator", { name: "Изменить ширину урока" })).toBeNull();
    expect(router.state.location.search).toBe("?lesson=first-steps");
    fireEvent.click(bar.getByRole("button", { name: "Развернуть урок", expanded: false }));
    expect(within(await lessonPanel()).getByRole("heading", { name: "Скажи привет" })).toBeVisible();
    expect(screen.getByText("editor")).toBe(canvas);
    expect(editor.text).toBe("print(42)");
  });

  it.fails("choosing another lesson while the panel is hidden opens its steps", async () => {
    setupLessons({ path: "/ide?lesson=first-steps" });
    fireEvent.click(within(await lessonPanel()).getByRole("button", { name: "Свернуть урок" }));
    fireEvent.click(within(await openPicker()).getByText("Циклы"));
    expect(await within(await lessonPanel()).findByRole("heading", { name: "Циклы" })).toBeVisible();
  });

  it("the collapsed lesson keeps a progress indicator and opens again", async () => {
    setupLessons({ path: "/ide?lesson=first-steps" });
    const panel = await lessonPanel();

    fireEvent.click(within(panel).getByRole("button", { name: "Свернуть урок" }));

    await waitFor(() => expect(screen.queryByText("Скажи привет")).toBeNull());
    expect(screen.getByRole("button", { name: "Развернуть урок" })).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Прогресс урока «Первые шаги»" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Развернуть урок" }));

    await screen.findByText("Скажи привет");
    expect(screen.queryByRole("button", { name: "Развернуть урок" })).toBeNull();
  });
});
