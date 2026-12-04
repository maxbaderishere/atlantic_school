// Messages between the main thread and the Python worker.
// The single contract both sides import: change it here, not in place.

/** Main thread -> worker. */
export const ToWorker = Object.freeze({
  // { type, interruptBuffer: SharedArrayBuffer(4), token: string | null }
  // Sent once, right after the worker is created. token: the access token (auth.js); the `mc`
  // module renews it with the refresh cookie when it expires.
  INIT: "init",
  // { type, files: { "main.py": "..." }, entry: "main.py" }
  RUN: "run",
});

/** Worker -> main thread. */
export const FromWorker = Object.freeze({
  // { type }  Pyodide loaded and mc.zip unpacked: the Run button may be enabled.
  READY: "ready",
  // { type, text }  A chunk of print() output.
  STDOUT: "stdout",
  // { type, text }  A chunk written to sys.stderr.
  STDERR: "stderr",
  // { type, error, details }  The student's code raised, or Python could not start.
  //   error: traceback trimmed to the student's frames (or why Python did not start).
  //   details: ErrorDetails below, or null when there are none (Python did not start).
  ERR: "err",
  // { type }  The run ended because Stop was pressed (KeyboardInterrupt).
  STOPPED: "stopped",
  // { type }  The run is over (after ERR or STOPPED too).
  DONE: "done",
});

/**
 * What the worker knows about the exception that ended a run, from mc._report.describe().
 * @typedef {object} ErrorDetails
 * @property {string} type Exception class, such as "TypeError" or "MCError".
 * @property {string} message str() of the exception.
 * @property {string | null} code MCError.code: "not_a_number", "unknown_block", ...
 * @property {string | null} field MCError.field: the argument, such as "x" or "block".
 * @property {string | null} name The missing name of a NameError.
 * @property {number | null} line Last line of the entry file the error passed through.
 */

/** Value written to the interrupt buffer on Stop: SIGINT, Python raises KeyboardInterrupt. */
export const SIGINT = 2;

/** File the worker runs. Other tabs are written next to it, so `import` works later. */
export const ENTRY_FILE = "main.py";
