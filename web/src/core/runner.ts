// Owns the Python worker: create, run, stop.
// The only module that talks to the worker; the rest of the page sees callbacks.
//
//   start()     -> if (!crossOriginIsolated) report it: Stop and wait() cannot work without it.
//                  sab = new SharedArrayBuffer(4)
//                  start the Pyodide module worker
//                  post ToWorker.INIT { interruptBuffer: sab, inputBuffer, tokenBuffer }
//   run(files)  -> post ToWorker.RUN; Run disabled, Stop enabled until DONE.
//   stop()      -> new Uint8Array(sab)[0] = SIGINT
//                  Atomics.notify(new Int32Array(sab), 0)   wakes a sleeping wait()
//                  cancelQuestion(inputBuffer)              wakes a waiting input()
//                  cancelQuestion(tokenBuffer)              wakes a command waiting for a token
//                  The loop gets KeyboardInterrupt at the next bytecode, or once the current
//                  XHR returns; the worker and Pyodide stay alive.
//   answer(text) -> the answer to input(): giveAnswer(inputBuffer) wakes the worker.
//   dispose()   -> worker.terminate(); forget the callbacks and the state; start() may be called again.
//   Routes FromWorker messages to onReady / onStdout / onStderr / onInput / onError / onStopped / onDone.

import { cancelQuestion, createInputBuffer, giveAnswer, isAsking } from "./input-channel.ts";
import { ToWorker, FromWorker, SIGINT, ENTRY_FILE } from "./protocol.ts";
import type { ErrorDetails, SentCommand } from "./protocol.ts";

export interface RunnerCallbacks {
  /** Gets a run token for the commands of the program; rejects when the student is signed out. */
  getToken?: () => Promise<string>;
  /** Python is loaded: Run may be enabled. */
  onReady?: () => void;
  onStdout?: (text: string) => void;
  onStderr?: (text: string) => void;
  /** The program called input() and waits for answer(). */
  onInput?: (prompt: string) => void;
  /** The program failed (traceback and details), or Python could not start (details null). */
  onError?: (error: string, details: ErrorDetails | null) => void;
  /** The program ended because of Stop. */
  onStopped?: () => void;
  /** The run is over: Run may be enabled again. commands: what the server carried out, in order. */
  onDone?: (commands: readonly SentCommand[]) => void;
}

type FromWorkerMessage =
  | { type: typeof FromWorker.READY | typeof FromWorker.STOPPED | typeof FromWorker.TOKEN }
  | { type: typeof FromWorker.DONE; commands: SentCommand[] }
  | { type: typeof FromWorker.STDOUT | typeof FromWorker.STDERR; text: string }
  | { type: typeof FromWorker.INPUT; prompt: string }
  | { type: typeof FromWorker.ERR; error: string; details?: ErrorDetails | null };

let callbacks: RunnerCallbacks = {};
let worker: Worker | null = null;
/** Pyodide reads SIGINT from byte 0. */
let interruptBytes: Uint8Array | null = null;
/** The same memory as a word: what wait() sleeps on. */
let interruptWord: Int32Array | null = null;
/** The answers to input(). */
let inputBuffer: SharedArrayBuffer | null = null;
/** The run tokens the worker asks for. */
let tokenBuffer: SharedArrayBuffer | null = null;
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
  inputBuffer = createInputBuffer();
  tokenBuffer = createInputBuffer();

  worker = new Worker(new URL("./worker/py-worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = ({ data }: MessageEvent<FromWorkerMessage>) => route(data);
  worker.onerror = (event) => {
    event.preventDefault();
    running = false;
    callbacks.onError?.(`Python worker crashed: ${event.message || "unknown error"}`, null);
  };
  worker.postMessage({
    type: ToWorker.INIT,
    interruptBuffer: sab,
    inputBuffer,
    tokenBuffer,
  });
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
  Atomics.store(interruptBytes!, 0, SIGINT); // before the wake-ups: the worker looks at it first
  Atomics.notify(interruptWord!, 0); // wakes a wait() at once
  cancelQuestion(inputBuffer!);
  cancelQuestion(tokenBuffer!);
}

/**
 * Answers the input() of the running program.
 * @returns False when the program does not wait for an answer.
 */
export function answer(text: string): boolean {
  return inputBuffer !== null && giveAnswer(inputBuffer, text);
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
  inputBuffer = null;
  tokenBuffer = null;
  ready = false;
  running = false;
}

/** Answers the worker that sleeps until it gets a run token; an empty answer when there is none. */
async function sendToken(): Promise<void> {
  const buffer = tokenBuffer; // dispose() may replace it while the server answers
  const token = await callbacks.getToken?.().catch(() => "");
  if (buffer) giveAnswer(buffer, token ?? "");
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
    case FromWorker.INPUT:
      // Stop may have taken the question back while its message was on the way
      if (inputBuffer && isAsking(inputBuffer)) callbacks.onInput?.(message.prompt);
      break;
    case FromWorker.TOKEN:
      void sendToken();
      break;
    case FromWorker.ERR:
      callbacks.onError?.(message.error, message.details ?? null);
      break;
    case FromWorker.STOPPED:
      callbacks.onStopped?.();
      break;
    case FromWorker.DONE:
      running = false;
      callbacks.onDone?.(message.commands);
      break;
  }
}
