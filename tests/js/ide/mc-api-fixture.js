// The manifest of mc for tests, built from pylib/atlantic_school by the same code the server runs
// (app/modules/execution/assets/mc_api.py), and handed to the static hints. Import it before asking them anything.

import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { useMcApi } from "../../../static/js/ide/completion.js";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));

/**
 * @param {string} mcDir The mc package folder.
 * @returns {import("../../../static/js/ide/mc-api.js").McApi}
 */
export function buildMcApi(mcDir = `${ROOT}pylib/atlantic_school`) {
  const run = spawnSync("python", ["-I", `${ROOT}app/modules/execution/assets/mc_api.py`, mcDir], { encoding: "utf-8" });
  if (run.error || run.status !== 0) {
    throw new Error(`python app/modules/execution/assets/mc_api.py failed (needs python 3.12+ on PATH): ${run.error ?? run.stderr}`);
  }
  return JSON.parse(run.stdout);
}

export const MC_API = buildMcApi();
useMcApi(MC_API);
