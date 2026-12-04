// Runs vitest with the arguments given, from this package's folder with the drive letter in upper case.
// Windows: a shell started in "c:\..." while Node resolves modules as "C:\..." makes vitest load
// itself twice, and every test file then fails with "failed to find the current suite".
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

let root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
if (/^[a-z]:/.test(root)) {
  root = root[0].toUpperCase() + root.slice(1);
}
const vitest = resolve(root, "node_modules", "vitest", "vitest.mjs");
const run = spawnSync(process.execPath, [vitest, ...process.argv.slice(2)], { cwd: root, stdio: "inherit" });
process.exit(run.status ?? 1);
