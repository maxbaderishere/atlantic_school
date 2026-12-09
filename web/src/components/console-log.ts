// Output log: stdout, stderr, the student's tracebacks and system lines ("Running...", "Stopped").
// It only holds entries as data (the view renders them as text, never as HTML) and caps their count.
//
// A `while True: print(...)` loop sends thousands of chunks a second, so chunks are queued
// and published once per animation frame, as one new snapshot.

export type OutputKind = "stdout" | "stderr" | "error" | "system";

export interface OutputEntry {
  id: number;
  text: string;
  kind: OutputKind;
}

/** Where a page writes: the console, or nothing (a page without one). */
export interface ConsoleLog {
  write(text: string, kind?: OutputKind): void;
  system(text: string): void;
  error(text: string): void;
  clear(): void;
}

export interface ConsoleStore extends ConsoleLog {
  subscribe(listener: () => void): () => void;
  getSnapshot(): readonly OutputEntry[];
}

/** Oldest entries are removed past this count, so a long run does not eat the page's memory. */
export const MAX_ENTRIES = 2000;

/** A page without a console: every call does nothing. */
export const NO_CONSOLE: ConsoleLog = Object.freeze({
  write() {},
  system() {},
  error() {},
  clear() {},
});

/**
 * Creates the log.
 * @param requestFrame Schedules the flush; the animation frame by default.
 */
export function createConsoleLog(
  requestFrame: (callback: () => void) => unknown = (cb) => requestAnimationFrame(cb),
): ConsoleStore {
  let entries: readonly OutputEntry[] = [];
  let queue: { text: string; kind: OutputKind }[] = [];
  let frameRequested = false;
  let nextId = 1;
  const listeners = new Set<() => void>();

  const notify = (): void => {
    for (const listener of [...listeners]) listener();
  };

  /** Adds the queued chunks into a new array, trims old entries and tells the subscribers. */
  const flush = (): void => {
    frameRequested = false;
    const added = queue.map(({ text, kind }) => ({ id: nextId++, text, kind }));
    queue = [];
    entries = [...entries, ...added].slice(-MAX_ENTRIES);
    notify();
  };

  const write = (text: string, kind: OutputKind = "stdout"): void => {
    queue.push({ text, kind });
    if (!frameRequested) {
      frameRequested = true;
      requestFrame(flush);
    }
  };

  return {
    write,
    /** Adds a message of the IDE itself, on its own line. */
    system: (text) => write(`${text}\n`, "system"),
    /** Adds an error: a traceback or a failure of the IDE, on its own line. */
    error: (text) => write(text.endsWith("\n") ? text : `${text}\n`, "error"),
    /** Empties the log, output still queued included. */
    clear() {
      queue = [];
      entries = [];
      notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => entries,
  };
}
