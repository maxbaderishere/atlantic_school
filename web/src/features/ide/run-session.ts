// The run logic of the editor pages without React: Python and editor readiness, Run, Stop and how
// errors are shown. The page (Ide) subscribes with useSyncExternalStore.
//
// Run is enabled once both Python and the editor are loaded, and while no program runs.
// Stop is enabled while a program runs; after a press it waits for the program to end
// (a request to the server in progress finishes first).

import type { ConsoleLog } from "../../components/console-log.ts";
import type { ErrorDetails } from "../../core/protocol.ts";
import type { RunnerCallbacks } from "../../core/runner.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import type { UiText } from "../../core/shared/ui-text.ts";

export interface ExplainedError {
  /** What the student reads instead of the traceback. */
  message: string;
  /** The Python error itself, shown below in a quieter line. */
  technical?: string;
}

/** What the run needs from the page (EditorPage in Ide.tsx). */
export interface RunPage {
  getFiles(): Record<string, string>;
  getEntry?(): string;
  onRunStart?(): void;
  explainError?(error: string, details: ErrorDetails | null): ExplainedError | null;
}

/** core/runner.ts; tests give a fake. */
export interface RunnerLike {
  start(handlers: RunnerCallbacks): boolean;
  run(files: Record<string, string>, entry?: string): boolean;
  stop(): void;
  isRunning(): boolean;
  dispose(): void;
}

/** Why the dot is what it is; the tooltip is made from it in the current language. */
export type PythonState =
  | { state: "loading" }
  | { state: "ready" }
  | { state: "error"; reason: "pythonFailed" | "editorFailed"; error: string };

export function statusTooltip(status: PythonState, text: UiText): string {
  if (status.state === "loading") return text.loadingPython;
  if (status.state === "ready") return text.pythonReady;
  return fillIn(text[status.reason], { error: status.error });
}

/** How a run ended: without an error, with one, or stopped by the student. */
export type RunOutcome = "ok" | "error" | "stopped";

export interface FinishedRun {
  /** The number of the finished run, from 1. */
  count: number;
  outcome: RunOutcome;
}

export interface RunSnapshot {
  python: PythonState;
  /** The page's editor has loaded. */
  editorReady: boolean;
  canRun: boolean;
  running: boolean;
  stopDisabled: boolean;
  /** The last finished run; null before the first one ends. */
  lastRun: FinishedRun | null;
}

export interface RunSession {
  subscribe(listener: () => void): () => void;
  getSnapshot(): RunSnapshot;
  /** log.system(loadingPython), then runner.start; false: log.system(runUnavailable). */
  start(token: string): boolean;
  editorLoaded(): void;
  editorFailed(error: unknown): void;
  run(): void;
  stop(): void;
  dispose(): void;
}

/** getText: the texts of the language at the moment of writing (the page may switch it). */
export function createRunSession(options: {
  runner: RunnerLike;
  getText: () => UiText;
  log: ConsoleLog;
  page: RunPage;
}): RunSession {
  const { runner, getText, log, page } = options;
  let pythonReady = false;
  let editorReady = false;
  let stopRequested = false;
  let python: PythonState = { state: "loading" };
  let lastRun: FinishedRun | null = null;
  /** The outcome of the run in progress; null when no run was started by run(). */
  let outcome: RunOutcome | null = null;
  const listeners = new Set<() => void>();

  const canRun = (): boolean => pythonReady && editorReady && !runner.isRunning();

  const makeSnapshot = (): RunSnapshot => {
    const running = runner.isRunning();
    return {
      python,
      editorReady,
      canRun: canRun(),
      running,
      stopDisabled: !running || stopRequested,
      lastRun,
    };
  };
  let snapshot = makeSnapshot();

  /** A new snapshot, then the subscribers. */
  const notify = (): void => {
    snapshot = makeSnapshot();
    for (const listener of [...listeners]) listener();
  };

  /** Python could not start (or its worker died): the dot turns red and says why. */
  const pythonFailed = (error: string): void => {
    pythonReady = false;
    python = { state: "error", reason: "pythonFailed", error };
    log.error(error);
    notify();
  };

  /** Shows a failed run: the page's explanation when it has one, else the traceback. */
  const showError = (error: string, details: ErrorDetails | null): void => {
    if (outcome === "ok") outcome = "error";
    if (!details) {
      pythonFailed(error); // not the student's program: Python itself failed
      return;
    }
    const explained = page.explainError?.(error, details) ?? null;
    if (!explained) {
      log.error(error);
      return;
    }
    log.error(explained.message);
    if (explained.technical) {
      log.system(fillIn(getText().pythonDetails, { error: explained.technical }));
    }
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => snapshot,
    start(token) {
      log.system(getText().loadingPython);
      const started = runner.start({
        token,
        onReady() {
          pythonReady = true;
          python = { state: "ready" };
          log.system(getText().pythonReady);
          notify();
        },
        onStdout: (chunk) => log.write(chunk, "stdout"),
        onStderr: (chunk) => log.write(chunk, "stderr"),
        onError: showError,
        onStopped() {
          if (outcome !== null) outcome = "stopped";
          log.system(getText().stopped);
        },
        onDone() {
          stopRequested = false;
          if (outcome !== null) {
            lastRun = { count: (lastRun?.count ?? 0) + 1, outcome };
            outcome = null;
          }
          notify();
        },
      });
      if (!started) {
        // runner.start has already reported why through onError: the dot is red
        log.system(getText().runUnavailable);
      }
      return started;
    },
    editorLoaded() {
      editorReady = true;
      notify();
    },
    editorFailed(err) {
      const error = String((err as { message?: unknown } | null)?.message ?? err);
      python = { state: "error", reason: "editorFailed", error };
      log.error(fillIn(getText().editorFailed, { error }));
      notify();
    },
    run() {
      if (!canRun()) return;
      log.clear();
      page.onRunStart?.();
      if (runner.run(page.getFiles(), page.getEntry?.())) {
        outcome = "ok";
        notify();
      }
    },
    stop() {
      if (!runner.isRunning()) return;
      runner.stop();
      stopRequested = true;
      log.system(getText().stopping);
      notify();
    },
    dispose() {
      runner.dispose();
      listeners.clear();
    },
  };
}
