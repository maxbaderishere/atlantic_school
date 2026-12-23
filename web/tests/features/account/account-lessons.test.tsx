// What a lesson that is over did to the balance, in the list of lessons (F4).
import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { entry, lesson, openAccount } from "./account-server.ts";

const charged = lesson(1, "Charged", -3);
const returned = lesson(2, "Returned", -2);
const free = lesson(3, "Free", -1);

const history = [
  entry(1, "purchase", 8),
  entry(2, "lesson", -1, { lesson_starts_at: charged.starts_at }),
  entry(3, "lesson", -1, { lesson_starts_at: returned.starts_at }),
  entry(4, "lesson_return", 1, { lesson_starts_at: returned.starts_at }),
];

const row = (group: string) => screen.getByText(group).closest("li")!;

afterEach(() => vi.unstubAllGlobals());

describe("lessons and the balance", () => {
  it("says which lesson was charged and which was given back", async () => {
    openAccount("/account/lessons", { left: { group: 7 }, lessons: [charged, returned, free], history });
    await waitFor(() => expect(row("Charged")).toHaveTextContent("Списан один урок"));
    expect(row("Returned")).toHaveTextContent("Урок вернулся на баланс");
    expect(row("Returned")).not.toHaveTextContent("Списан один урок");
    expect(row("Free")).not.toHaveTextContent("Списан один урок");
    expect(row("Free")).not.toHaveTextContent("Урок вернулся на баланс");
  });

  it("shows the lessons without marks when the history cannot be loaded", async () => {
    const { asked } = openAccount("/account/lessons", {
      left: { group: 7 },
      lessons: [charged, returned],
      history,
      down: ["/api/my/balance/history"],
    });
    expect(await screen.findByText("Charged")).toBeVisible();
    expect(screen.getByText("Returned")).toBeVisible();
    await waitFor(() => expect(asked("/api/my/balance/history")).not.toHaveLength(0));
    expect(screen.queryByText("Списан один урок")).toBeNull();
    expect(screen.queryByText("Урок вернулся на баланс")).toBeNull();
  });
});

describe("which lessons the mark is for", () => {
  // F11
  it.fails("does not mark the cancelled lesson whose time was used again", async () => {
    const again = lesson(2, "Again", -3, { starts_at: charged.starts_at, ends_at: charged.ends_at });
    const cancelled = lesson(1, "Cancelled", -3, {
      starts_at: charged.starts_at,
      ends_at: charged.ends_at,
      status: "cancelled",
    });
    openAccount("/account/lessons", {
      left: { group: 7 },
      lessons: [cancelled, again],
      history: [entry(1, "lesson", -1, { lesson_starts_at: charged.starts_at })],
    });
    await waitFor(() => expect(row("Again")).toHaveTextContent("Списан один урок"));
    expect(row("Cancelled")).not.toHaveTextContent("Списан один урок");
  });

  // F11
  it.fails("marks a lesson that was finished before its time", async () => {
    const early = lesson(1, "Early", -0.01, { status: "conducted" });
    early.ends_at = new Date(Date.now() + 45 * 60_000).toISOString();
    openAccount("/account/lessons", {
      left: { group: 7 },
      lessons: [early],
      history: [entry(1, "lesson", -1, { lesson_starts_at: early.starts_at })],
    });
    await waitFor(() => expect(row("Early")).toHaveTextContent("Списан один урок"));
  });
});
