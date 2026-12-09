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
//   dispose()   -> worker.terminate(); forget the callbacks and the state; start() may be called again.
//   Routes FromWorker messages to onReady / onStdout / onStderr / onError / onStopped / onDone.

import { ToWorker, FromWorker, SIGINT, ENTRY_FILE } from "./protocol.ts";
import type { ErrorDetails } from "./protocol.ts";

export interface RunnerCallbacks {
  /** Access token; the `mc` module sends it and renews it itself. */
  token?: string | null;
  /** Python is loaded: Run may be enabled. */
  onReady?: () => void;
  onStdout?: (text: string) => void;
  onStderr?: (text: string) => void;
  /** The program failed (traceback and details), or Python could not start (details null). */
  onError?: (error: string, details: ErrorDetails | null) => void;
  /** The program ended because of Stop. */
  onStopped?: () => void;
  /** The run is over: Run may be enabled again. */
  onDone?: () => void;
}

type FromWorkerMessage =
  | { type: typeof FromWorker.READY | typeof FromWorker.STOPPED | typeof FromWorker.DONE }
  | { type: typeof FromWorker.STDOUT | typeof FromWorker.STDERR; text: string }
  | { type: typeof FromWorker.ERR; error: string; details?: ErrorDetails | null };

let callbacks: RunnerCallbacks = {};
let worker: Worker | null = null;
/** Pyodide reads SIGINT from byte 0. */
let interruptBytes: Uint8Array | null = null;
/** The same memory as a word: what wait() sleeps on. */
let interruptWord: Int32Array | null = null;
let ready = false;
let running = false;

/**
 * Creates the worker and starts loading Python; call once, when the page opens.
 * @param handlers
 * @returns False when the page is not cross-origin isolated and Python cannot run.
 */
export function start(handlers: RunnerCallbacks): boolean {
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

  worker = new Worker(new URL("./worker/py-worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = ({ data }: MessageEvent<FromWorkerMessage>) => route(data);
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
 * @param files File name -> source code; must contain the entry file.
 * @param entry The file to run.
 * @returns False when Python is not ready yet or a program is already running.
 */
export function run(files: Record<string, string>, entry: string = ENTRY_FILE): boolean {
  if (!ready || running) {
    return false;
  }
  running = true;
  worker!.postMessage({ type: ToWorker.RUN, files, entry });
  return true;
}

/** Asks the running program to stop; does nothing when no program runs. */
export function stop() {
  if (!running) {
    return;
  }
  interruptBytes![0] = SIGINT;
  Atomics.notify(interruptWord!, 0); // wakes a wait() at once
}

/** @returns True while a program runs. */
export function isRunning(): boolean {
  return running;
}

/** Ends the worker and forgets the page's callbacks; start() may be called again after it. */
export function dispose(): void {
  if (worker) {
    worker.onmessage = null;
    worker.onerror = null;
    worker.terminate();
  }
  worker = null;
  callbacks = {};
  interruptBytes = null;
  interruptWord = null;
  ready = false;
  running = false;
}

/**
 * Turns a worker message into a callback.
 * @param message
 */
function route(message: FromWorkerMessage) {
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
