// The manifest of mc for tests, built from pylib/atlantic_school by the same code the server runs
// (app/modules/execution/assets/mc_api.py), and handed to the static hints. Import it before asking them anything.

import { spawnSync } from "node:child_process";
import path from "node:path";

import { useMcApi as registerMcApi } from "../../../src/core/ide/completion.ts";
import type { McApi } from "../../../src/core/ide/mc-api.ts";
import { ROOT } from "../../paths.ts";

/**
 * @param mcDir The mc package folder.
 */
export function buildMcApi(mcDir: string = path.join(ROOT, "pylib/atlantic_school")): McApi {
  const run = spawnSync("python", ["-I", path.join(ROOT, "app/modules/execution/assets/mc_api.py"), mcDir], {
    encoding: "utf-8",
  });
  if (run.error || run.status !== 0) {
    throw new Error(
      `python app/modules/execution/assets/mc_api.py failed (needs python 3.12+ on PATH): ${run.error ?? run.stderr}`,
    );
  }
  return JSON.parse(run.stdout) as McApi;
}

export const MC_API = buildMcApi();
registerMcApi(MC_API);
