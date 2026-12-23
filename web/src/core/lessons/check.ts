// Checks of lesson tasks: decide from a finished run whether the task is done.
import type { SentCommand } from "../protocol.ts";
import type { CheckType, TaskStep } from "./format.ts";

// Same union as `RunOutcome` in features/ide/run-session.ts: the core does not import features/.
export type RunOutcome = "ok" | "error" | "stopped";

export interface RunResult {
  outcome: RunOutcome;
  /** What the server carried out during the run, in order. */
  commands: readonly SentCommand[];
}

export type CheckResult = "passed" | "failed";

/** Seam for future checks (for example of the world): a new implementation, the panel stays. */
export interface TaskCheck {
  check(task: TaskStep, run: RunResult): Promise<CheckResult>;
}

export type AutoCheckType = Exclude<CheckType, "none">;
export type TaskChecks = Readonly<Record<AutoCheckType, TaskCheck>>;

/** Passes when the program ended without an error and was not stopped. */
export const runOkCheck: TaskCheck = {
  check: (_task, run) => Promise.resolve(run.outcome === "ok" ? "passed" : "failed"),
};

export const DEFAULT_CHECKS: TaskChecks = { "run-ok": runOkCheck };
