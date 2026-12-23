import { describe, expect, it } from "vitest";

import { DEFAULT_CHECKS, runOkCheck, type RunOutcome } from "../../../src/core/lessons/check.ts";
import type { TaskStep } from "../../../src/core/lessons/format.ts";

const text = { ru: "x", "pt-br": "x" };
const task: TaskStep = {
  kind: "task",
  id: "tower",
  title: text,
  body: text,
  hints: { ru: [], "pt-br": [] },
  check: { type: "run-ok" },
};

describe("commandsCheck", () => {
  const judged: TaskStep = { ...task, check: { type: "commands", needs: [{ chat: {} }] } };
  const said = [{ type: "player", name: "message", args: { text: "hi" } }];

  it("passes a run whose commands meet the needs", async () => {
    expect(await DEFAULT_CHECKS.commands.check(judged, { outcome: "ok", commands: said })).toBe("passed");
  });

  it("names the first requirement that is missing", async () => {
    expect(await DEFAULT_CHECKS.commands.check(judged, { outcome: "ok", commands: [] })).toEqual({
      missing: { need: { chat: {} }, found: 0, count: 1 },
    });
  });

  it.each<RunOutcome>(["error", "stopped"])("run %s is just failed", async (outcome) => {
    expect(await DEFAULT_CHECKS.commands.check(judged, { outcome, commands: said })).toBe("failed");
  });
});

describe("runOkCheck", () => {
  it.each<[RunOutcome, string]>([
    ["ok", "passed"],
    ["error", "failed"],
    ["stopped", "failed"],
  ])("run %s gives %s", async (outcome, expected) => {
    expect(await runOkCheck.check(task, { outcome, commands: [] })).toBe(expected);
  });

  it("is the default check of run-ok", () => {
    expect(DEFAULT_CHECKS["run-ok"]).toBe(runOkCheck);
  });
});
