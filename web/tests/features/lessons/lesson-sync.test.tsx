// Scenarios of the lesson mode: the progress of a student on two computers.
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, onTestFinished, vi } from "vitest";

import { fakeProgressServer } from "./fake-progress-server.ts";
import { lessonPanel, openPicker, setupLessons, toolbar } from "./lesson-setup.tsx";

const TOKEN = "token-1";

/** What this computer remembers of a student. */
function onThisComputer(
  lessons: Record<string, { done: string[]; hints?: Record<string, number>; projectId?: number }>,
) {
  const entries = Object.entries(lessons).map(
    ([id, { done, hints = {}, projectId = null }]) => [id, { done, hints, projectId }] as const,
  );
  return {
    "mcide:lessons:user-1": JSON.stringify({ version: 1, lessons: Object.fromEntries(entries), free: {} }),
  };
}

const firstSteps = (panel: HTMLElement): HTMLElement =>
  within(panel).getByRole("progressbar", { name: "Прогресс урока «Первые шаги»" });

/** Reads the theory step of the first lesson: it is done. */
async function readTheory(panel: HTMLElement): Promise<void> {
  fireEvent.click(within(panel).getByText("Что такое программа"));
  fireEvent.click(await within(panel).findByRole("button", { name: "← Назад" }));
}

describe("progress on two computers", () => {
  it("a lesson passed on another computer is marked in the list", async () => {
    const server = fakeProgressServer();
    server.keep(TOKEN, { lesson_id: "loops", done: ["about"] });
    setupLessons({ path: "/ide?lesson=first-steps" });
    await lessonPanel();

    const dialog = await openPicker();

    expect(await within(dialog).findByText("Пройден")).toBeInTheDocument();
  });

  it("what was done before the server kept progress goes to it", async () => {
    const server = fakeProgressServer();
    setupLessons({
      path: "/ide?lesson=first-steps",
      storage: onThisComputer({ "first-steps": { done: ["intro"], hints: { hello: 1 } } }),
    });
    const panel = await lessonPanel();

    await waitFor(() =>
      expect(server.record(TOKEN, "first-steps")).toMatchObject({ done: ["intro"], hints: { hello: 1 } }),
    );
    expect(firstSteps(panel)).toHaveAttribute("aria-valuenow", "1");
  });

  it("steps of both computers are put together", async () => {
    const server = fakeProgressServer();
    server.keep(TOKEN, { lesson_id: "first-steps", done: ["hello"] });
    setupLessons({
      path: "/ide?lesson=first-steps",
      storage: onThisComputer({ "first-steps": { done: ["intro"] } }),
    });
    const panel = await lessonPanel();

    await waitFor(() => expect(firstSteps(panel)).toHaveAttribute("aria-valuenow", "2"));
    await waitFor(() =>
      expect([...(server.record(TOKEN, "first-steps")?.done ?? [])].sort()).toEqual(["hello", "intro"]),
    );
  });

  it("a step goes to the server without a reload", async () => {
    const server = fakeProgressServer();
    setupLessons({ path: "/ide?lesson=first-steps" });

    await readTheory(await lessonPanel());

    await waitFor(() => expect(server.record(TOKEN, "first-steps")?.done).toEqual(["intro"]));
  });

  it("a step done without a connection is sent when it is back", async () => {
    const server = fakeProgressServer();
    server.connection = "offline";
    setupLessons({ path: "/ide?lesson=first-steps" });
    const panel = await lessonPanel();

    await readTheory(panel);
    await waitFor(() => expect(firstSteps(panel)).toHaveAttribute("aria-valuenow", "1"));

    server.connection = "online";
    act(() => void window.dispatchEvent(new Event("online")));

    await waitFor(() => expect(server.record(TOKEN, "first-steps")?.done).toEqual(["intro"]));
  });

  it("another computer opens the project of the lesson and makes no second one", async () => {
    const server = fakeProgressServer();
    server.keep(TOKEN, { lesson_id: "loops", project_id: 101 });
    const { api, editor } = setupLessons({
      path: "/ide?lesson=loops",
      projects: [{ id: 101, name: "Циклы", text: "# from the other computer" }],
    });

    await within(await toolbar()).findByRole("button", { name: /Циклы/ });

    expect(api.calls.filter(([kind]) => kind === "create")).toEqual([]);
    expect(editor.text).toBe("# from the other computer");
  });

  it("a project deleted here gives way to the one another computer made", async () => {
    const server = fakeProgressServer();
    server.keep(TOKEN, { lesson_id: "loops", project_id: 101 });
    const { api, editor } = setupLessons({
      path: "/ide?lesson=loops",
      projects: [{ id: 101, name: "Циклы", text: "# from the other computer" }],
      storage: onThisComputer({ loops: { done: ["about"], projectId: 55 } }),
    });

    await within(await toolbar()).findByRole("button", { name: /Циклы/ });

    expect(api.calls.filter(([kind]) => kind === "create")).toEqual([]);
    expect(editor.text).toBe("# from the other computer");
    await waitFor(() =>
      expect(server.record(TOKEN, "loops")).toMatchObject({ done: ["about"], project_id: 101 }),
    );
  });

  it("theory read again is not sent again", async () => {
    const server = fakeProgressServer();
    setupLessons({ path: "/ide?lesson=first-steps" });
    const panel = await lessonPanel();
    await readTheory(panel);
    await waitFor(() => {
      expect(server.record(TOKEN, "first-steps")?.done).toEqual(["intro"]);
      expect(server.record(TOKEN, "first-steps")?.project_id).not.toBeNull();
    });
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    const sent = server.uploads.length;

    await readTheory(panel);
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(server.uploads).toHaveLength(sent);
  });

  it("a silent server does not keep the lesson and its project waiting", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const server = fakeProgressServer();
    server.connection = "silent";
    const { api } = setupLessons({ path: "/ide?lesson=loops" });
    await lessonPanel();
    await toolbar();

    await act(() => vi.advanceTimersByTimeAsync(5000));

    await waitFor(() =>
      expect(api.calls.filter(([kind]) => kind === "create")).toEqual([["create", "Циклы"]]),
    );
  });

  it("the next student on this computer gets nothing of the first one's progress", async () => {
    const server = fakeProgressServer();
    setupLessons({
      path: "/ide?lesson=loops",
      storage: onThisComputer({ "first-steps": { done: ["intro"] } }),
      session: {
        accessToken: "token-2",
        user: { id: "user-2", username: "lena", mc_nick: "Alex", role: "student" },
      },
    });
    const panel = await lessonPanel();
    expect(await within(panel).findByRole("progressbar", { name: "Прогресс урока «Циклы»" })).toHaveAttribute(
      "aria-valuenow",
      "0",
    );

    fireEvent.click(within(panel).getByText("Что такое цикл"));
    fireEvent.click(await within(panel).findByRole("button", { name: "← Назад" }));
    await screen.findByText("Урок пройден!");
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    const sent = server.uploads.flatMap((upload) => upload.records.map((record) => record.lesson_id));
    expect(sent).not.toContain("first-steps");
    expect(server.record("token-2", "first-steps")).toBeUndefined();
  });
});
