// Runs the programs of the lessons with run_lessons.py: one Python for all of them.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";

import type { SentCommand } from "../../src/core/protocol.ts";
import { ROOT } from "../paths.ts";

const RUNNER = path.join(import.meta.dirname, "run_lessons.py");

const probe = spawnSync("python", ["-I", "-c", "import sys; print(sys.version_info >= (3, 14))"], {
  encoding: "utf-8",
});
export const SKIP = probe.error || probe.stdout.trim() !== "True" ? "needs python 3.14 on PATH" : false;

/** What stands and what the player has before a run. */
export interface World {
  typed?: string[];
  blocks?: [number, number, number, string][];
  level?: number;
  inventory?: Record<string, number>;
  /** Where the player stands each time the program asks; the last place repeats. */
  positions?: [number, number, number][];
}

export type Program = ({ files: Record<string, string> } | { answer: string }) & {
  world?: World;
  seed?: number;
};

export interface ProgramRun {
  commands: SentCommand[];
  error: string | null;
}

export function runLessons(programs: readonly Program[]): ProgramRun[] {
  const run = spawnSync("python", ["-I", RUNNER, ROOT], {
    input: JSON.stringify({ programs }),
    encoding: "utf-8",
    maxBuffer: 512 * 1024 * 1024,
  });
  assert.equal(run.status, 0, run.stderr);
  return (JSON.parse(run.stdout) as { results: ProgramRun[] }).results;
}
