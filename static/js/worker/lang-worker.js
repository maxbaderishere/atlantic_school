// Module worker of the IDE hints: Jedi in a Pyodide of its own (docs/PLAN_ide_hints.md, phase 2).
// It never runs the student's code: Jedi only reads it. The worker that runs programs is
// py-worker.js; this one keeps answering while a program runs, and Stop does not touch it.
//
// Startup, on ToLangWorker.INIT:
//   1. loadPyodide({ indexURL: PYODIDE_URL }), loadPackage("jedi") (and parso).
//   2. fetch MC_ZIP_URL and HINTS_ZIP_URL, unpack both into the cwd: mc/ and mcide_hints.py.
//   3. hints = mcide_hints.Hints(HINTS_PROJECT_DIR); two questions to warm Jedi up (it reads the
//      builtins' stubs and mc once, ~0.4 s each).
//   4. FromLangWorker.READY, or FAILED: the IDE keeps its static hints.
//
// Then FILES and ASK messages wait in a queue; each turn takes the newest FILES and the newest
// question of each method (lang-queue.js), answers the stale ones with null, asks Jedi the rest.

import { FromLangWorker, ToLangWorker } from "../protocol.js";
import { HINTS_ZIP_URL, MC_ZIP_URL, PYODIDE_URL } from "../config.js";
import { pickLatest } from "./lang-queue.js";

/** Where the student's files are written for Jedi; py-worker's PROJECT_DIR is another worker's. */
const HINTS_PROJECT_DIR = "/home/hints-project";

const METHODS = new Set(["complete", "describe", "signatures", "hover", "check"]);

/** @type {any} Pyodide once loaded. */
let pyodide = null;
/** @type {any} The Python Hints object once loaded. */
let hints = null;
/** @type {any[]} Messages waiting for the next turn. */
let waiting = [];
let turnPlanned = false;

self.onmessage = ({ data }) => {
  if (data.type === ToLangWorker.INIT) {
    init();
    return;
  }
  waiting.push(data);
  if (hints && !turnPlanned) {
    turnPlanned = true;
    setTimeout(turn, 0); // lets the messages that are already on their way join this turn
  }
};

async function init() {
  try {
    const { loadPyodide } = await import(`${PYODIDE_URL}pyodide.mjs`);
    pyodide = await loadPyodide({ indexURL: PYODIDE_URL });
    await pyodide.loadPackage("jedi");
    for (const url of [MC_ZIP_URL, HINTS_ZIP_URL]) {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Could not load ${url}: HTTP ${response.status}`);
      }
      pyodide.unpackArchive(await response.arrayBuffer(), "zip");
    }
    const scope = pyodide.globals.get("dict")();
    scope.set("_dir", HINTS_PROJECT_DIR);
    hints = pyodide.runPython("from mcide_hints import Hints\nHints(_dir)", { globals: scope });
    scope.destroy();
    // Warm-up: Jedi reads the builtins' stubs and the mc package once (~0.4 s each)
    call("complete", { source: "pri", path: "main.py", line: 1, column: 4 });
    call("complete", { source: "mc.", path: "main.py", line: 1, column: 4 });
    self.postMessage({ type: FromLangWorker.READY });
    if (waiting.length) {
      turnPlanned = true;
      setTimeout(turn, 0);
    }
  } catch (error) {
    self.postMessage({ type: FromLangWorker.FAILED, error: String(error?.message ?? error) });
  }
}

/** Does the waiting work: the newest files, then the newest question of each method. */
function turn() {
  turnPlanned = false;
  const { files, asks, stale } = pickLatest(waiting);
  waiting = [];
  for (const message of stale) {
    self.postMessage({ type: FromLangWorker.ANSWER, id: message.id, result: null });
  }
  if (files) {
    const py = pyodide.toPy(files);
    try {
      hints.set_files(py);
    } catch (error) {
      console.warn("IDE hints: could not write the files", error);
    } finally {
      py.destroy();
    }
  }
  for (const message of asks) {
    const result = METHODS.has(message.method) ? call(message.method, message.args) : null;
    self.postMessage({ type: FromLangWorker.ANSWER, id: message.id, result });
  }
}

/**
 * Asks the Python Hints object; a failure is logged and answered with null.
 * @param {string} method A Hints method.
 * @param {{ source: string, path: string, line: number, column: number, name?: string }} args
 * @returns {any} Plain JS data, or null.
 */
function call(method, { source, path, line, column, name }) {
  let result = null;
  try {
    const args = method === "check" ? [source, path]
      : method === "describe" ? [source, path, line, column, name]
      : [source, path, line, column];
    result = hints[method](...args);
    return result?.toJs ? result.toJs({ dict_converter: Object.fromEntries }) : (result ?? null);
  } catch (error) {
    console.warn(`IDE hints: ${method} failed`, error);
    return null;
  } finally {
    result?.destroy?.();
  }
}
