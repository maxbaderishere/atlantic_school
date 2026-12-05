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

import { FromLangWorker, ToLangWorker } from "../protocol.ts";
import { HINTS_ZIP_URL, MC_ZIP_URL, PYODIDE_URL } from "../config.ts";
import { pickLatest } from "./lang-queue.ts";
import type { LangMessage } from "./lang-queue.ts";
import { loadPyodideFrom } from "./pyodide.ts";
import type { PyProxy, Pyodide } from "./pyodide.ts";

/** Where the student's files are written for Jedi; py-worker's PROJECT_DIR is another worker's. */
const HINTS_PROJECT_DIR = "/home/hints-project";

const METHODS = new Set(["complete", "describe", "signatures", "hover", "check"]);

type HintsMethod = "complete" | "describe" | "signatures" | "hover" | "check";

/** The Python Hints object (pylib/mcide_hints.py). */
type Hints = Record<HintsMethod, (...args: unknown[]) => unknown> & {
  set_files(files: PyProxy): void;
};

/** What a Hints method returns: a PyProxy to convert and free, or a plain value. */
type HintsResult = { toJs?: (options: object) => unknown; destroy?: () => void } | null | undefined;

/** A question's arguments, as ToLangWorker.ASK sends them. */
interface AskArgs {
  source: string;
  path: string;
  line: number;
  column: number;
  name?: string;
}

/** Pyodide once loaded. */
let pyodide: Pyodide | null = null;
/** The Python Hints object once loaded. */
let hints: Hints | null = null;
/** Messages waiting for the next turn. */
let waiting: LangMessage[] = [];
let turnPlanned = false;

self.onmessage = ({ data }: MessageEvent<LangMessage | { type: typeof ToLangWorker.INIT }>) => {
  if (data.type === ToLangWorker.INIT) {
    void init();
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
    pyodide = await loadPyodideFrom(PYODIDE_URL);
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
    hints = pyodide.runPython("from mcide_hints import Hints\nHints(_dir)", {
      globals: scope,
    }) as Hints;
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
    const message = (error as { message?: unknown } | null | undefined)?.message ?? error;
    self.postMessage({ type: FromLangWorker.FAILED, error: String(message) });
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
    const py = pyodide!.toPy(files);
    try {
      hints!.set_files(py);
    } catch (error) {
      console.warn("IDE hints: could not write the files", error);
    } finally {
      py.destroy();
    }
  }
  for (const message of asks) {
    const result = METHODS.has(message.method) ? call(message.method, message.args as AskArgs) : null;
    self.postMessage({ type: FromLangWorker.ANSWER, id: message.id, result });
  }
}

/**
 * Asks the Python Hints object; a failure is logged and answered with null.
 * @param method A Hints method.
 * @param args The question's arguments.
 * @returns Plain JS data, or null.
 */
function call(method: string, { source, path, line, column, name }: AskArgs): unknown {
  let result: HintsResult = null;
  try {
    const args =
      method === "check"
        ? [source, path]
        : method === "describe"
          ? [source, path, line, column, name]
          : [source, path, line, column];
    result = hints![method as HintsMethod](...args) as HintsResult;
    return result?.toJs ? result.toJs({ dict_converter: Object.fromEntries }) : (result ?? null);
  } catch (error) {
    console.warn(`IDE hints: ${method} failed`, error);
    return null;
  } finally {
    result?.destroy?.();
  }
}
