// The page's side of the language worker (worker/lang-worker.js): starts it, sends the project's
// files, asks questions and waits for answers no longer than a timeout. Until the worker is READY,
// after FAILED, on a timeout and for a stale question the answer is null, and the IDE shows its
// static hints instead (ide/hints.js).

import { FromLangWorker, ToLangWorker } from "../protocol.ts";

/** An answer later than this is dropped: the static hints are shown instead. */
const ANSWER_TIMEOUT_MS = 1500;

/** Files are sent after the student stops typing for this long. */
const FILES_DELAY_MS = 300;

export interface LangClient {
  /** Jedi answers. */
  isReady: () => boolean;
  /** Settles once: true on READY, false on FAILED. */
  whenReady: () => Promise<boolean>;
  /** The project's files changed. */
  setFiles: (files: Record<string, string>) => void;
  /** An answer, or null. */
  ask: (method: string, args: object) => Promise<unknown>;
  /** Stops the worker. */
  dispose: () => void;
}

/** What the language worker posts (FromLangWorker). */
interface LangWorkerMessage {
  type: string;
  error?: string;
  id?: number;
  result?: unknown;
}

/**
 * Starts the language worker in the background.
 * @param options For the tests.
 * @param options.createWorker
 * @param options.timeout ms to wait for an answer.
 * @param options.filesDelay ms to wait before sending files.
 */
export function startLangClient({
  createWorker = () => new Worker(new URL("../worker/lang-worker.ts", import.meta.url), { type: "module" }),
  timeout = ANSWER_TIMEOUT_MS,
  filesDelay = FILES_DELAY_MS,
}: {
  createWorker?: () => Worker;
  timeout?: number;
  filesDelay?: number;
} = {}): LangClient {
  let ready = false;
  let settle: (value: boolean) => void = () => {};
  const readiness = new Promise<boolean>((resolve) => {
    settle = resolve;
  });
  let failed = false;
  let nextId = 1;
  const waiting = new Map<number, (result: unknown) => void>();
  /** Files not sent yet. */
  let files: Record<string, string> | null = null;
  let filesTimer: ReturnType<typeof setTimeout> | null = null;

  const worker = createWorker();
  worker.onmessage = ({ data }: MessageEvent<LangWorkerMessage>) => {
    if (data.type === FromLangWorker.READY) {
      ready = true;
      settle(true);
      sendFiles();
    } else if (data.type === FromLangWorker.FAILED) {
      failed = true;
      settle(false);
      console.warn(`IDE hints: Jedi did not start, static hints only: ${data.error}`);
    } else if (data.type === FromLangWorker.ANSWER) {
      waiting.get(data.id as number)?.(data.result);
    }
  };
  worker.onerror = (event) => {
    failed = true;
    settle(false);
    console.warn("IDE hints: the language worker failed", event.message ?? event);
    for (const resolve of waiting.values()) {
      resolve(null);
    }
  };
  worker.postMessage({ type: ToLangWorker.INIT });

  function sendFiles() {
    if (filesTimer !== null) {
      clearTimeout(filesTimer);
    }
    filesTimer = null;
    if (ready && files) {
      worker.postMessage({ type: ToLangWorker.FILES, files });
      files = null;
    }
  }

  return {
    isReady: () => ready && !failed,

    whenReady: () => readiness,

    setFiles(next) {
      files = next;
      if (filesTimer !== null) {
        clearTimeout(filesTimer);
      }
      filesTimer = setTimeout(sendFiles, filesDelay);
    },

    ask(method, args) {
      if (!ready || failed) {
        return Promise.resolve(null);
      }
      if (files) {
        sendFiles(); // the question may be about a file just added
      }
      const id = nextId++;
      return new Promise((resolve) => {
        const timer = setTimeout(() => finish(null), timeout);
        function finish(result: unknown) {
          clearTimeout(timer);
          waiting.delete(id);
          resolve(result);
        }
        waiting.set(id, finish);
        worker.postMessage({ type: ToLangWorker.ASK, id, method, args });
      });
    },

    dispose() {
      settle(false);
      if (filesTimer !== null) {
        clearTimeout(filesTimer);
      }
      worker.terminate();
      for (const resolve of waiting.values()) {
        resolve(null);
      }
    },
  };
}
