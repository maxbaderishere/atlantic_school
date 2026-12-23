import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { runStarted } from "../ide/fake-runner.ts";
import { lessonPanel, openPicker, readyToRun, setupLessons, toolbar } from "./lesson-setup.tsx";

afterEach(() => {
  vi.unstubAllGlobals();
});

async function askInLesson(): Promise<void> {
  const { runner } = setupLessons({ path: "/ide?lesson=first-steps" });
  await readyToRun(runner);
  fireEvent.click(within(await lessonPanel()).getByText("Скажи привет"));
  fireEvent.click(screen.getByRole("button", { name: "Консоль" }));
  fireEvent.click(screen.getByRole("button", { name: "Старт" }));
  await runStarted(runner);
  act(() => runner.ask("Как тебя зовут? "));
  expect(screen.getByRole("textbox", { name: "Как тебя зовут?" })).toHaveFocus();
}

describe("lesson visibility", () => {
  it.fails("Back and Forward open the destination lesson even after hiding the previous one", async () => {
    const { router } = setupLessons({ path: "/ide?lesson=first-steps" });
    fireEvent.click(within(await openPicker()).getByText("Циклы"));
    await within(await lessonPanel()).findByRole("heading", { name: "Циклы" });
    const bar = within(await toolbar());
    fireEvent.click(bar.getByRole("button", { name: "Свернуть урок" }));
    await act(() => router.navigate(-1));
    expect(within(await lessonPanel()).getByRole("heading", { name: "Первые шаги" })).toBeVisible();
    fireEvent.click(bar.getByRole("button", { name: "Свернуть урок" }));
    await act(() => router.navigate(1));
    expect(within(await lessonPanel()).getByRole("heading", { name: "Циклы" })).toBeVisible();
  });

  it.fails("input uncovers the answer field on a phone and the same task can be reopened", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      media: query,
      matches: query.includes("max-width"),
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
    }));
    await askInLesson();
    expect(screen.queryByRole("complementary", { name: "Урок" })).toBeNull();
    fireEvent.click(within(await toolbar()).getByRole("button", { name: "Развернуть урок" }));
    expect(within(await lessonPanel()).getByRole("heading", { name: "Скажи привет" })).toBeVisible();
  });

  it("input leaves the lesson beside the console on a wide screen", async () => {
    await askInLesson();
    expect(within(await lessonPanel()).getByRole("heading", { name: "Скажи привет" })).toBeVisible();
  });
});
