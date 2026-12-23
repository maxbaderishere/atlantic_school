// Both courses and how far the student is in each (F7).
import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Lesson } from "../../../src/core/lessons/format.ts";
import { lessonsOf } from "../../../src/features/lessons/catalog.ts";
import { openAccount, record } from "./account-server.ts";

const blocks = lessonsOf("blocks");
const python = lessonsOf("python");
const steps = (lesson: Lesson) => lesson.steps.map((step) => step.id);
const address = (lesson: Lesson) => `/${lesson.language === "python" ? "ide" : "blocks"}?lesson=${lesson.id}`;

/** The row of a lesson, found by the link that opens it. */
function row(lesson: Lesson): HTMLElement {
  const link = document.querySelector(`a[href="${address(lesson)}"]`);
  expect(link).not.toBeNull();
  return link!.closest("li")!;
}

afterEach(() => vi.unstubAllGlobals());

describe("the courses in the account", () => {
  it("shows both courses with a done, a started and a new lesson", async () => {
    const [done, started, fresh] = [blocks[0]!, blocks[1]!, blocks[2]!];
    openAccount("/account/progress", {
      progress: [record(done.id, steps(done)), record(started.id, [steps(started)[0]!])],
    });
    expect(await screen.findByText("Пройдено уроков: 1 из 24")).toBeVisible();
    expect(screen.getByText("Пройдено уроков: 0 из 36")).toBeVisible();

    expect(row(done)).toHaveTextContent(done.title.ru);
    expect(row(done)).toHaveTextContent("Пройден");
    expect(row(started)).toHaveTextContent("Начат");
    expect(row(started)).toHaveTextContent(`Шагов: 1 из ${steps(started).length}`);
    expect(row(fresh)).toHaveTextContent("Не начат");
    expect(row(python[0]!)).toHaveTextContent(python[0]!.title.ru);
  });

  it("shows the progress of this computer and sends it to the server", async () => {
    const done = blocks[0]!;
    const { server } = openAccount("/account/progress", {
      local: { [done.id]: { done: steps(done), hints: {}, projectId: null } },
    });
    expect(await screen.findByText("Пройдено уроков: 1 из 24")).toBeVisible();
    await waitFor(() =>
      expect(server.progress).toEqual([expect.objectContaining({ lesson_id: done.id, done: steps(done) })]),
    );
  });
});

describe("the courses without the server of progress", () => {
  it("shows what this computer has", async () => {
    const done = blocks[0]!;
    openAccount("/account/progress", {
      local: { [done.id]: { done: steps(done), hints: {}, projectId: null } },
      down: ["/api/my/progress"],
    });
    expect(await screen.findByText("Пройдено уроков: 1 из 24")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Попробовать ещё раз" })).toBeNull();
  });
});
