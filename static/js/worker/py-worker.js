// Module worker: runs ALL of the student's code in Pyodide.
// Only calls into the `mc` package leave the browser, as synchronous XHR to /api/execute.
//
// Startup (once per worker), on ToWorker.INIT { interruptBuffer, token }:
//   1. loadPyodide({ indexURL: PYODIDE_URL }) with stdout/stderr batched into STDOUT / STDERR.
//   2. pyodide.setInterruptBuffer(new Uint8Array(interruptBuffer)).
//      self.interruptState = new Int32Array(interruptBuffer): mc.utils.wait sleeps on it.
//      self.mcToken = token: mc._client sends it as "Authorization: Bearer" and replaces it
//      when it expires (POST /api/auth/refresh with the cookie).
//   3. fetch(MC_ZIP_URL) -> pyodide.unpackArchive(buf, "zip"): mc/ lands in the cwd, on sys.path.
//   4. post FromWorker.READY.
//
// On ToWorker.RUN (one run at a time):
//   1. interruptBuffer[0] = 0 (a Stop left over from the last run).
//   2. Write files into the Pyodide FS (for now only main.py).
//   3. globals = a fresh dict: runs do not leak variables into each other.
//   4. runPython(PRELUDE, { globals }).
//   5. runPythonAsync(code, { globals, filename: ENTRY_FILE }): line numbers match the editor.
//   6. KeyboardInterrupt -> FromWorker.STOPPED; other PythonError -> FromWorker.ERR with the
//      traceback trimmed to frames of the student's files and the details of the exception
//      (mc._report.describe(sys.last_exc)); always FromWorker.DONE at the end.

import { ToWorker, FromWorker, ENTRY_FILE } from "../protocol.js";
import { PYODIDE_URL, MC_ZIP_URL } from "../config.js";

/** Auto-imports: the student writes no import lines; mc.__all__ decides what they see. */
const PRELUDE = `
import mc
from mc import *
`;

/**
 * Forgets the student's own modules imported by the last run, so an edited tab is imported anew.
 * Receives the module names as the global `_modules`.
 */
const FORGET_MODULES = `
import importlib, sys
for _name in _modules:
    sys.modules.pop(_name, None)
importlib.invalidate_caches()
`;

/** Pushes out a last line printed without "\n": batched output waits for a newline. */
const FLUSH_OUTPUT = `
import sys
sys.stdout.flush()
sys.stderr.flush()
`;

/**
 * Details of the exception that ended the run, as JSON; Pyodide keeps it in sys.last_exc.
 * Receives the entry file name as the global `_entry`.
 */
const DESCRIBE_ERROR = `
import json, sys
from mc._report import describe
json.dumps(describe(sys.last_exc, _entry))
`;

/** Start of a traceback frame line: `  File "main.py", line 3, in <module>`. */
const FRAME_RE = /^ {2}File "([^"]+)"/;

let pyodide = null;
let interruptView = null;
let running = false;

self.onmessage = async ({ data }) => {
  switch (data.type) {
    case ToWorker.INIT:
      await init(data.interruptBuffer, data.token);
      break;
    case ToWorker.RUN:
      await run(data.files, data.entry ?? ENTRY_FILE);
      break;
  }
};

/**
 * Loads Pyodide and the `mc` package, then reports READY.
 * A failure is reported as ERR: the page stays without a working Run button.
 * @param {SharedArrayBuffer} interruptBuffer Shared with the main thread for Stop and wait().
 * @param {string | null} token IDE access token, read by the `mc` package.
 */
async function init(interruptBuffer, token) {
  self.mcToken = token ?? null;
  try {
    const { loadPyodide } = await import(`${PYODIDE_URL}pyodide.mjs`);
    pyodide = await loadPyodide({
      indexURL: PYODIDE_URL,
      stdout: (text) => post(FromWorker.STDOUT, { text: `${text}\n` }),
      stderr: (text) => post(FromWorker.STDERR, { text: `${text}\n` }),
    });

    interruptView = new Uint8Array(interruptBuffer);
    pyodide.setInterruptBuffer(interruptView);
    self.interruptState = new Int32Array(interruptBuffer);

    const response = await fetch(MC_ZIP_URL);
    if (!response.ok) {
      throw new Error(`Could not load ${MC_ZIP_URL}: HTTP ${response.status}`);
    }
    pyodide.unpackArchive(await response.arrayBuffer(), "zip");

    post(FromWorker.READY);
  } catch (error) {
    post(FromWorker.ERR, { error: `Python failed to start: ${error.message}`, details: null });
  }
}

/**
 * Runs the student's program; always ends with DONE.
 * @param {Record<string, string>} files File name -> source code.
 * @param {string} entry The file to run.
 */
async function run(files, entry) {
  if (!pyodide || running) {
    return; // the runner enables Run only after READY and until DONE
  }
  running = true;
  interruptView[0] = 0;

  const globals = pyodide.globals.get("dict")();
  try {
    writeFiles(files);
    globals.set("__name__", "__main__");
    pyodide.runPython(PRELUDE, { globals });
    await pyodide.runPythonAsync(files[entry], { globals, filename: entry });
  } catch (error) {
    report(error, Object.keys(files), entry);
  } finally {
    flushOutput();
    globals.destroy();
    running = false;
    post(FromWorker.DONE);
  }
}

/**
 * Writes the editor's files into the cwd and drops their old modules from sys.modules.
 * @param {Record<string, string>} files File name -> source code.
 */
function writeFiles(files) {
  const modules = Object.keys(files)
    .filter((name) => name.endsWith(".py"))
    .map((name) => name.slice(0, -".py".length));
  for (const [name, code] of Object.entries(files)) {
    pyodide.FS.writeFile(name, code);
  }

  const scope = pyodide.globals.get("dict")();
  const names = pyodide.toPy(modules);
  try {
    scope.set("_modules", names);
    pyodide.runPython(FORGET_MODULES, { globals: scope });
  } finally {
    names.destroy();
    scope.destroy();
  }
}

/**
 * Sends the outcome of a failed run: STOPPED for Stop, ERR for everything else.
 * @param {Error} error What runPython threw.
 * @param {string[]} studentFiles Names of the files the student wrote.
 * @param {string} entry The file that was run.
 */
function report(error, studentFiles, entry) {
  if (error.type === "KeyboardInterrupt") {
    post(FromWorker.STOPPED);
  } else if (error instanceof pyodide.ffi.PythonError) {
    post(FromWorker.ERR, { error: trimTraceback(error.message, studentFiles), details: describeError(entry) });
  } else {
    post(FromWorker.ERR, { error: String(error), details: null });
  }
}

/**
 * Asks the `mc` package what the last exception was.
 * @param {string} entry The file that was run.
 * @returns {import("../protocol.js").ErrorDetails | null} Null when it cannot be told.
 */
function describeError(entry) {
  const scope = pyodide.globals.get("dict")();
  try {
    scope.set("_entry", entry);
    return JSON.parse(pyodide.runPython(DESCRIBE_ERROR, { globals: scope }));
  } catch {
    return null; // the traceback is still shown
  } finally {
    scope.destroy();
  }
}

/**
 * Keeps only the frames of the student's files; headers and the exception text stay.
 * A frame is its `  File "..."` line plus the indented source and caret lines after it.
 * @param {string} traceback Full traceback text from Pyodide.
 * @param {string[]} studentFiles Names of the files the student wrote.
 * @returns {string}
 */
function trimTraceback(traceback, studentFiles) {
  const isStudentFile = (path) =>
    studentFiles.some((name) => path === name || path.endsWith(`/${name}`));

  const kept = [];
  let keepFrame = true;
  for (const line of traceback.split("\n")) {
    const frame = FRAME_RE.exec(line);
    if (frame) {
      keepFrame = isStudentFile(frame[1]);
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
    pyodide.runPython(FLUSH_OUTPUT);
  } catch {
    // nothing to report: the output is lost, the run is already over
  }
}

/**
 * @param {string} type A FromWorker value.
 * @param {object} [fields] The rest of the message.
 */
function post(type, fields = {}) {
  self.postMessage({ type, ...fields });
}
