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
