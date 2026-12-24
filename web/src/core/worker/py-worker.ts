// Module worker: runs ALL of the student's code in Pyodide.
// Only calls into the `mc` package leave the browser, as synchronous XHR to /api/execute.
//
// Startup (once per worker), on ToWorker.INIT { interruptBuffer, inputBuffer, tokenBuffer }:
//   1. loadPyodide({ indexURL: PYODIDE_URL }) with stdout/stderr batched into STDOUT / STDERR.
//   2. pyodide.setInterruptBuffer(new Uint8Array(interruptBuffer)).
//      self.interruptState = new Int32Array(interruptBuffer): atlantic_school.utils.wait sleeps on it.
//      self.askInput: input() of the student posts INPUT and sleeps on the inputBuffer (input-channel.ts).
//      self.askToken: atlantic_school._client gets a run token from the page the same way, keeps it in
//      self.mcToken and sends it as "Authorization: Bearer". It opens only the game commands. The
//      browser itself keeps the worker away from the rest of the API (Content-Security-Policy of this
//      script: web/Caddyfile, app/modules/pages/web_router.py, vite.config.ts).
//   3. fetch(MC_ZIP_URL) -> pyodide.unpackArchive(buf, "zip"): atlantic_school/ lands in the cwd, on sys.path;
//      then alias_mc() makes every module also importable as mc (old projects with `import mc`),
//      and install_input() replaces Python's input, which has no keyboard to read here.
//   4. post FromWorker.READY.
//
// On ToWorker.RUN (one run at a time):
//   1. interruptBuffer[0] = 0 (a Stop left over from the last run).
//   2. Empty PROJECT_DIR and write the editor's files into it (a file deleted in the editor must
//      not stay importable); PROJECT_DIR is first on sys.path, and the modules of this and the last
//      run are dropped from sys.modules, so an edited file is imported anew.
//   3. globals = a fresh dict: runs do not leak variables into each other.
//   4. runPython(PRELUDE, { globals }).
//   5. runPythonAsync(code, { globals, filename: ENTRY_FILE }): line numbers match the editor.
//   6. KeyboardInterrupt -> FromWorker.STOPPED; other PythonError -> FromWorker.ERR with the
//      traceback trimmed to frames of the student's files and the details of the exception
//      (atlantic_school._report.describe(sys.last_exc)); always FromWorker.DONE at the end, with the
//      commands the server carried out (atlantic_school/_journal.py, cleared before the program).

import { waitForAnswer } from "../input-channel.ts";
import { ToWorker, FromWorker, ENTRY_FILE } from "../protocol.ts";
import type { ErrorDetails, SentCommand } from "../protocol.ts";
import { PYODIDE_URL, MC_ZIP_URL } from "../config.ts";
import { PROJECT_DIR, createProjectFiles } from "./project-files.ts";
import { loadPyodideFrom } from "./pyodide.ts";
import type { Pyodide } from "./pyodide.ts";

declare global {
  interface Window {
    /** The run token, kept here by atlantic_school._client; null before the first command. */
    mcToken: string | null;
    /** Asks the page for a run token and blocks until it answers; undefined after Stop. */
    askToken: () => string | undefined;
    /** The interrupt buffer, which mc.utils.wait sleeps on. */
    interruptState: Int32Array;
    /** Asks the student and blocks until the answer, for atlantic_school._input; undefined after Stop. */
    askInput: (prompt: string) => string | undefined;
  }
}

type ToWorkerMessage =
  | {
      type: typeof ToWorker.INIT;
      interruptBuffer: SharedArrayBuffer;
      inputBuffer: SharedArrayBuffer;
      tokenBuffer: SharedArrayBuffer;
    }
  | { type: typeof ToWorker.RUN; files: Record<string, string>; entry?: string };

/**
 * Auto-import of the package only: the student writes mc.world.place(...) or
 * `import atlantic_school as mc` himself; an old `import mc` works through alias_mc. Names are
 * imported by the student (from atlantic_school.world import place). McConstructor's programs import their names in their
 * own first lines (constructor/program.js).
 */
const PRELUDE = `
import atlantic_school as mc
`;

/**
 * Old projects: `import mc` and `from mc.world import place` (atlantic_school/_legacy.py);
 * input() through the page (atlantic_school/_input.py); closed modules (atlantic_school/_imports.py).
 */
const SET_UP_PACKAGE = `
from atlantic_school._imports import guard_imports
from atlantic_school._input import install_input
from atlantic_school._legacy import alias_mc
alias_mc()
install_input()
guard_imports("${PROJECT_DIR}")
`;

/** Pushes out a last line printed without "\n": batched output waits for a newline or fsync. */
const FLUSH_OUTPUT = `
import os, sys
for stream in (sys.stdout, sys.stderr):
    stream.flush()
    os.fsync(stream.fileno())
`;

/**
 * Details of the exception that ended the run, as JSON; Pyodide keeps it in sys.last_exc.
 * Receives the entry file name as the global `_entry`.
 */
const DESCRIBE_ERROR = `
import json, sys
from atlantic_school._report import describe
json.dumps(describe(sys.last_exc, _entry))
`;

/** The journal of the commands the server carried out: empty before a run, read after it. */
const CLEAR_JOURNAL = `
from atlantic_school import _journal
_journal.clear()
`;
const DUMP_JOURNAL = `
from atlantic_school import _journal
_journal.dump()
`;

/** Start of a traceback frame line: `  File "main.py", line 3, in <module>`. */
const FRAME_RE = /^ {2}File "([^"]+)"/;

let pyodide: Pyodide | null = null;
let interruptView: Uint8Array | null = null;
let running = false;
let projectFiles: ReturnType<typeof createProjectFiles> | null = null;

self.onmessage = async ({ data }: MessageEvent<ToWorkerMessage>) => {
  switch (data.type) {
    case ToWorker.INIT:
      await init(data.interruptBuffer, data.inputBuffer, data.tokenBuffer);
      break;
    case ToWorker.RUN:
      await run(data.files, data.entry ?? ENTRY_FILE);
      break;
  }
};

/**
 * Loads Pyodide and the `mc` package, then reports READY.
 * A failure is reported as ERR: the page stays without a working Run button.
 * @param interruptBuffer Shared with the main thread for Stop and wait().
 * @param inputBuffer Shared with the main thread for the answers to input().
 * @param tokenBuffer Shared with the main thread for the run tokens.
 */
async function init(
  interruptBuffer: SharedArrayBuffer,
  inputBuffer: SharedArrayBuffer,
  tokenBuffer: SharedArrayBuffer,
) {
  self.mcToken = null;
  try {
    pyodide = await loadPyodideFrom(PYODIDE_URL, {
      stdout: (text) => post(FromWorker.STDOUT, { text: `${text}\n` }),
      stderr: (text) => post(FromWorker.STDERR, { text: `${text}\n` }),
    });

    interruptView = new Uint8Array(interruptBuffer);
    pyodide.setInterruptBuffer(interruptView);
    const interruptState = new Int32Array(interruptBuffer);
    self.interruptState = interruptState;
    const isStopped = () => Atomics.load(interruptState, 0) !== 0;
    self.askInput = (prompt) =>
      waitForAnswer(inputBuffer, () => post(FromWorker.INPUT, { prompt }), isStopped);
    self.askToken = () => waitForAnswer(tokenBuffer, () => post(FromWorker.TOKEN), isStopped);

    const response = await fetch(MC_ZIP_URL);
    if (!response.ok) {
      throw new Error(`Could not load ${MC_ZIP_URL}: HTTP ${response.status}`);
    }
    pyodide.unpackArchive(await response.arrayBuffer(), "zip");
    // A scope of its own, so that only `mc` lands in the student's globals.
    const scope = pyodide.globals.get("dict")();
    try {
      pyodide.runPython(SET_UP_PACKAGE, { globals: scope });
    } finally {
      scope.destroy();
    }
    projectFiles = createProjectFiles(pyodide);

    post(FromWorker.READY);
  } catch (error) {
    post(FromWorker.ERR, {
      error: `Python failed to start: ${(error as Error).message}`,
      details: null,
    });
  }
}

/**
 * Runs the student's program; always ends with DONE.
 * @param files File name -> source code.
 * @param entry The file to run.
 */
async function run(files: Record<string, string>, entry: string) {
  if (!pyodide || running) {
    return; // the runner enables Run only after READY and until DONE
  }
  running = true;
  interruptView![0] = 0;

  const globals = pyodide.globals.get("dict")();
  try {
    projectFiles!.write(files);
    clearJournal();
    globals.set("__name__", "__main__");
    pyodide.runPython(PRELUDE, { globals });
    await pyodide.runPythonAsync(files[entry]!, { globals, filename: entry });
  } catch (error) {
    report(error, Object.keys(files), entry);
  } finally {
    flushOutput();
    globals.destroy();
    running = false;
    post(FromWorker.DONE, { commands: sentCommands() });
  }
}

/** Runs a service script in a scope of its own, so nothing lands in the student's globals. */
function runInOwnScope(code: string): unknown {
  const scope = pyodide!.globals.get("dict")();
  try {
    return pyodide!.runPython(code, { globals: scope });
  } finally {
    scope.destroy();
  }
}

/** Empties the journal; an older mc.zip has none, and the program runs without it. */
function clearJournal(): void {
  try {
    runInOwnScope(CLEAR_JOURNAL);
  } catch {
    // sentCommands() then reports no commands
  }
}

/** @returns The commands of the run; empty when the journal cannot be read. */
function sentCommands(): SentCommand[] {
  try {
    return JSON.parse(runInOwnScope(DUMP_JOURNAL) as string) as SentCommand[];
  } catch {
    return []; // DONE must reach the page anyway
  }
}

/**
 * Sends the outcome of a failed run: STOPPED for Stop, ERR for everything else.
 * @param error What runPython threw.
 * @param studentFiles Names of the files the student wrote.
 * @param entry The file that was run.
 */
function report(error: unknown, studentFiles: string[], entry: string) {
  if ((error as { type?: unknown }).type === "KeyboardInterrupt") {
    post(FromWorker.STOPPED);
  } else if (error instanceof pyodide!.ffi.PythonError) {
    post(FromWorker.ERR, {
      error: trimTraceback(error.message, studentFiles),
      details: describeError(entry),
    });
  } else {
    post(FromWorker.ERR, { error: String(error), details: null });
  }
}

/**
 * Asks the `mc` package what the last exception was.
 * @param entry The file that was run.
 * @returns Null when it cannot be told.
 */
function describeError(entry: string): ErrorDetails | null {
  const scope = pyodide!.globals.get("dict")();
  try {
    scope.set("_entry", entry);
    return JSON.parse(pyodide!.runPython(DESCRIBE_ERROR, { globals: scope }) as string) as ErrorDetails;
  } catch {
    return null; // the traceback is still shown
  } finally {
    scope.destroy();
  }
}

/**
 * Keeps only the frames of the student's files; headers and the exception text stay.
 * Paths into PROJECT_DIR become bare file names: `File "house.py"`, as on the tab.
 * A frame is its `  File "..."` line plus the indented source and caret lines after it.
 * @param traceback Full traceback text from Pyodide.
 * @param studentFiles Names of the files the student wrote.
 */
function trimTraceback(traceback: string, studentFiles: string[]): string {
  const isStudentFile = (path: string) =>
    studentFiles.some((name) => path === name || path.endsWith(`/${name}`));

  const kept = [];
  let keepFrame = true;
  for (const line of traceback.replaceAll(`File "${PROJECT_DIR}/`, 'File "').split("\n")) {
    const frame = FRAME_RE.exec(line);
    if (frame) {
      keepFrame = isStudentFile(frame[1]!);
    } else if (!line.startsWith("    ")) {
      keepFrame = true; // left the frame: a header or the exception text
    }
    if (keepFrame) {
      kept.push(line);
    }
  }
  return kept.join("\n");
}

/** Sends output still waiting for a newline; a failure here must not hide the run's result. */
function flushOutput() {
  try {
    pyodide!.runPython(FLUSH_OUTPUT);
  } catch {
    // nothing to report: the output is lost, the run is already over
  }
}

/**
 * @param type A FromWorker value.
 * @param fields The rest of the message.
 */
function post(type: (typeof FromWorker)[keyof typeof FromWorker], fields: object = {}) {
  self.postMessage({ type, ...fields });
}
