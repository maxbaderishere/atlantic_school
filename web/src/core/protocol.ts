// Messages between the main thread and the Python worker.
// The single contract both sides import: change it here, not in place.

import type { ErrorCode } from "../api/types.ts";

/** Main thread -> worker. */
export const ToWorker = Object.freeze({
  // { type, interruptBuffer: SharedArrayBuffer(4), inputBuffer: SharedArrayBuffer, tokenBuffer: SharedArrayBuffer }
  // Sent once, right after the worker is created. inputBuffer: the answers to input()
  // (input-channel.ts). tokenBuffer: the same for the answers to TOKEN.
  INIT: "init",
  // { type, files: { "main.py": "..." }, entry: "main.py" }
  RUN: "run",
} as const);

/** Worker -> main thread. */
export const FromWorker = Object.freeze({
  // { type }  Pyodide loaded and mc.zip unpacked: the Run button may be enabled.
  READY: "ready",
  // { type, text }  A chunk of print() output.
  STDOUT: "stdout",
  // { type, text }  A chunk written to sys.stderr.
  STDERR: "stderr",
  // { type, prompt }  The program called input() and sleeps until the page answers through the
  // inputBuffer. prompt: the question, may be empty.
  INPUT: "input",
  // { type }  The `mc` module needs a run token (the first command, or the last one expired) and sleeps
  // until the page answers through the tokenBuffer; an empty answer: signed out. The worker never
  // gets the access token: the student's code could read it.
  TOKEN: "token",
  // { type, error, details }  The student's code raised, or Python could not start.
  //   error: traceback trimmed to the student's frames (or why Python did not start).
  //   details: ErrorDetails below, or null when there are none (Python did not start).
  ERR: "err",
  // { type }  The run ended because Stop was pressed (KeyboardInterrupt).
  STOPPED: "stopped",
  // { type, commands }  The run is over (after ERR or STOPPED too). commands: SentCommand[], what the
  // program sent to /api/execute and the server carried out, in order (atlantic_school/_journal.py).
  DONE: "done",
} as const);

/** A command of the program that the server has carried out. */
export interface SentCommand {
  type: string;
  name: string;
  args: Record<string, unknown>;
}

/** What the worker knows about the exception that ended a run, from atlantic_school._report.describe(). */
export interface ErrorDetails {
  /** Exception class, such as "TypeError" or "OutOfWorldError". */
  type: string;
  /** str() of the exception. */
  message: string;
  /** MinecraftError.code (mc.errors): "not_a_number", "unknown_block", ... */
  code: ErrorCode | null;
  /** MinecraftError.field: the argument, such as "x" or "block". */
  field: string | null;
  /** The missing name of a NameError. */
  name: string | null;
  /** Last line of the entry file the error passed through. */
  line: number | null;
}

/** Value written to the interrupt buffer on Stop: SIGINT, Python raises KeyboardInterrupt. */
export const SIGINT = 2;

/** File the worker runs. Other tabs are written next to it, so `import` works later. */
export const ENTRY_FILE = "main.py";

// ---------------------------------------------------------------------------------------------
// Main thread <-> language worker (worker/lang-worker.js): IDE hints from Jedi. A worker of its own,
// so hints work while a program runs and Stop never touches them.

/** Main thread -> language worker. */
export const ToLangWorker = Object.freeze({
  // { type }  Sent once: load Pyodide, Jedi, mc.zip and mcide.zip, then READY or FAILED.
  INIT: "init",
  // { type, files: { "main.py": "...", ... } }  The project's files, so `import house` is known.
  FILES: "files",
  // { type, id, method, args }  A question; answered by ANSWER with the same id.
  //   method: "complete" | "describe" | "signatures" | "hover" | "check" (pylib/mcide_hints.py Hints).
  //   args: { source, path, line, column } (+ name for "describe"; "check" reads only source
  //   and path); lines and columns from 1.
  //   Of several questions with the same method waiting, only the newest is asked: the others are
  //   answered with null at once, as the student has typed on.
  ASK: "ask",
} as const);

/** Language worker -> main thread. */
export const FromLangWorker = Object.freeze({
  // { type }  Jedi is loaded and warmed up.
  READY: "ready",
  // { type, error }  Jedi could not be loaded: the IDE keeps its static hints.
  FAILED: "failed",
  // { type, id, result }  result: what the Hints method returned, or null (stale, or it failed).
  ANSWER: "answer",
} as const);
