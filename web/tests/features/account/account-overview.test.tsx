// The first screen of the account: what comes next (F8).
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { lessonsOf } from "../../../src/features/lessons/catalog.ts";
import { lesson, openAccount, project, record } from "./account-server.ts";

const blocks = lessonsOf("blocks");
const MINUTE = 1 / (24 * 60);

const lessonLink = (name: string) => screen.findByRole("link", { name });

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the overview", () => {
  it("shows the nearest planned lesson and skips a cancelled one", async () => {
    openAccount("/account", {
      lessons: [lesson(1, "Cancelled", 1, { status: "cancelled" }), lesson(2, "Alpha", 2)],
    });
    expect(await screen.findByText("Последние проекты")).toBeVisible();
    expect(await screen.findByText("Следующий урок")).toBeVisible();
    expect(await screen.findByText("Alpha")).toBeVisible();
    expect(screen.queryByText("Cancelled")).toBeNull();
    expect(screen.queryByText("Скоро начнётся")).toBeNull();
  });

  it("says that a lesson half an hour away starts soon", async () => {
    openAccount("/account", { lessons: [lesson(1, "Alpha", 30 * MINUTE)] });
    expect(await screen.findByText("Последние проекты")).toBeVisible();
    expect(await screen.findByText("Скоро начнётся")).toBeVisible();
  });

  it("offers to go on with the lesson that was started", async () => {
    const started = blocks[1]!;
    openAccount("/account", { progress: [record(started.id, [started.steps[0]!.id])] });
    expect(await screen.findByText("Продолжить курс")).toBeVisible();
    expect(await lessonLink("Продолжить урок")).toHaveAttribute("href", `/blocks?lesson=${started.id}`);
    expect(screen.getByText(started.title.ru)).toBeVisible();
  });

  it("offers the first lesson to a newcomer", async () => {
    openAccount("/account");
    expect(await lessonLink("Начать урок")).toHaveAttribute("href", `/blocks?lesson=${blocks[0]!.id}`);
    expect(screen.getByText("Здесь появятся твои проекты.")).toBeVisible();
  });

  it("shows the last three projects of both languages and opens one", async () => {
    const { router } = openAccount("/account", {
      projects: [
        project(1, "Oldest", "python", 9),
        project(2, "Castle", "mcconstructor", 2),
        project(3, "Snake", "python", 1),
        project(4, "Bridge", "mcconstructor", 3),
      ],
    });
    expect(await screen.findByText("Snake")).toBeVisible();
    expect(screen.getByText("Castle")).toBeVisible();
    expect(screen.getByText("Bridge")).toBeVisible();
    expect(screen.queryByText("Oldest")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Snake/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/ide"));
    expect(localStorage.getItem("mcide:project:python:user-1")).toBe("3");
  });

  it("leads a teacher to the panel and asks for no balance", async () => {
    const { asked } = openAccount("/account", { role: "teacher" });
    expect(await screen.findByText("Последние проекты")).toBeVisible();
    // One link is in the header, the other on the overview
    const links = screen.getAllByRole("link", { name: "Панель учителя" });
    expect(links).toHaveLength(2);
    expect(links[1]).toHaveAttribute("href", "/teacher");
    expect(asked("/api/my/balance")).toHaveLength(0);
  });

  it("keeps the other blocks when the projects cannot be loaded", async () => {
    openAccount("/account", { lessons: [lesson(1, "Alpha", 2)], down: ["/api/projects"] });
    expect(await screen.findByText("Alpha")).toBeVisible();
    expect(await lessonLink("Начать урок")).toBeVisible();
    expect(await screen.findByRole("button", { name: "Попробовать ещё раз" })).toBeVisible();
  });

  it("keeps the other blocks when the lessons cannot be loaded", async () => {
    openAccount("/account", {
      projects: [project(1, "Castle", "mcconstructor", 1)],
      down: ["/api/my/lessons"],
    });
    expect(await screen.findByText("Castle")).toBeVisible();
    expect(await screen.findByRole("button", { name: "Попробовать ещё раз" })).toBeVisible();
  });
});

describe("the nearest lesson as time goes", () => {
  it("says that a lesson that has begun is going on", async () => {
    openAccount("/account", { lessons: [lesson(1, "Alpha", -10 * MINUTE, { status: "planned" })] });
    expect(await screen.findByText("Урок идёт сейчас")).toBeVisible();
  });

  it("looks at the clock again every minute", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    openAccount("/account", { lessons: [lesson(1, "Alpha", 61.5 * MINUTE)] });
    expect(await screen.findByText("Alpha")).toBeVisible();
    expect(screen.queryByText("Скоро начнётся")).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(2 * 60_000));
    expect(screen.getByText("Скоро начнётся")).toBeVisible();
    await act(() => vi.advanceTimersByTimeAsync(61 * 60_000));
    expect(screen.getByText("Урок идёт сейчас")).toBeVisible();
  });
});
