// Owns the Python worker: create, run, stop.
// The only module that talks to the worker; the rest of the page sees callbacks.
//
//   start()     -> if (!crossOriginIsolated) report it: Stop and wait() cannot work without it.
//                  sab = new SharedArrayBuffer(4)
//                  worker = new Worker("/static/js/worker/py-worker.js", { type: "module" })
//                  post ToWorker.INIT { interruptBuffer: sab, token }
//   run(files)  -> post ToWorker.RUN; Run disabled, Stop enabled until DONE.
//   stop()      -> new Uint8Array(sab)[0] = SIGINT
//                  Atomics.notify(new Int32Array(sab), 0)   wakes a sleeping wait()
//                  The loop gets KeyboardInterrupt at the next bytecode, or once the current
//                  XHR returns; the worker and Pyodide stay alive.
//   Routes FromWorker messages to onReady / onStdout / onStderr / onError / onStopped / onDone.

import { ToWorker, FromWorker, SIGINT, ENTRY_FILE } from "./protocol.js";

const WORKER_URL = "/static/js/worker/py-worker.js";

/**
 * @typedef {object} RunnerCallbacks
 * @property {string | null} [token]          Access token; the `mc` module sends it and renews it itself.
 * @property {() => void} [onReady]           Python is loaded: Run may be enabled.
 * @property {(text: string) => void} [onStdout]
 * @property {(text: string) => void} [onStderr]
 * @property {(error: string, details: import("./protocol.js").ErrorDetails | null) => void} [onError]
 *   The program failed (traceback and details), or Python could not start (details null).
 * @property {() => void} [onStopped]         The program ended because of Stop.
 * @property {() => void} [onDone]            The run is over: Run may be enabled again.
 */

/** @type {RunnerCallbacks} */
let callbacks = {};
/** @type {Worker | null} */
let worker = null;
/** @type {Uint8Array | null} Pyodide reads SIGINT from byte 0. */
let interruptBytes = null;
/** @type {Int32Array | null} The same memory as a word: what wait() sleeps on. */
let interruptWord = null;
let ready = false;
let running = false;

/**
 * Creates the worker and starts loading Python; call once, when the page opens.
 * @param {RunnerCallbacks} handlers
 * @returns {boolean} False when the page is not cross-origin isolated and Python cannot run.
 */
export function start(handlers) {
  callbacks = handlers;
  if (!self.crossOriginIsolated) {
    // Without isolation there is no SharedArrayBuffer: no Stop, no wait(), and `import atlantic_school` fails
    callbacks.onError?.(
      "The page is not cross-origin isolated (COOP/COEP headers are missing): Python cannot start.",
      null,
    );
    return false;
  }

  const sab = new SharedArrayBuffer(4);
  interruptBytes = new Uint8Array(sab);
  interruptWord = new Int32Array(sab);

  worker = new Worker(WORKER_URL, { type: "module" });
  worker.onmessage = ({ data }) => route(data);
  worker.onerror = (event) => {
    event.preventDefault();
    running = false;
    callbacks.onError?.(`Python worker crashed: ${event.message || "unknown error"}`, null);
  };
  worker.postMessage({ type: ToWorker.INIT, interruptBuffer: sab, token: handlers.token ?? null });
  return true;
}

/**
 * Runs the student's program.
 * @param {Record<string, string>} files File name -> source code; must contain the entry file.
 * @param {string} [entry] The file to run.
 * @returns {boolean} False when Python is not ready yet or a program is already running.
 */
export function run(files, entry = ENTRY_FILE) {
  if (!ready || running) {
    return false;
  }
  running = true;
  worker.postMessage({ type: ToWorker.RUN, files, entry });
  return true;
}

/** Asks the running program to stop; does nothing when no program runs. */
export function stop() {
  if (!running) {
    return;
  }
  interruptBytes[0] = SIGINT;
  Atomics.notify(interruptWord, 0); // wakes a wait() at once
}

/** @returns {boolean} True while a program runs. */
export function isRunning() {
  return running;
}

/**
 * Turns a worker message into a callback.
 * @param {{ type: string, text?: string, error?: string, details?: object | null }} message
 */
function route(message) {
  switch (message.type) {
    case FromWorker.READY:
      ready = true;
      callbacks.onReady?.();
      break;
    case FromWorker.STDOUT:
      callbacks.onStdout?.(message.text);
      break;
    case FromWorker.STDERR:
      callbacks.onStderr?.(message.text);
      break;
    case FromWorker.ERR:
      callbacks.onError?.(message.error, message.details ?? null);
      break;
    case FromWorker.STOPPED:
      callbacks.onStopped?.();
      break;
    case FromWorker.DONE:
      running = false;
      callbacks.onDone?.();
      break;
  }
}
