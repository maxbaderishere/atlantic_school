// The page's side of the language worker (worker/lang-worker.js): starts it, sends the project's
// files, asks questions and waits for answers no longer than a timeout. Until the worker is READY,
// after FAILED, on a timeout and for a stale question the answer is null, and the IDE shows its
// static hints instead (ide/hints.js).

import { FromLangWorker, ToLangWorker } from "../protocol.js";

const WORKER_URL = "/static/js/worker/lang-worker.js";

/** An answer later than this is dropped: the static hints are shown instead. */
const ANSWER_TIMEOUT_MS = 1500;

/** Files are sent after the student stops typing for this long. */
const FILES_DELAY_MS = 300;

/**
 * @typedef {object} LangClient
 * @property {() => boolean} isReady Jedi answers.
 * @property {() => Promise<boolean>} whenReady Settles once: true on READY, false on FAILED.
 * @property {(files: Record<string, string>) => void} setFiles The project's files changed.
 * @property {(method: string, args: object) => Promise<any>} ask An answer, or null.
 * @property {() => void} dispose Stops the worker.
 */

/**
 * Starts the language worker in the background.
 * @param {object} [options] For the tests.
 * @param {(url: string) => Worker} [options.createWorker]
 * @param {number} [options.timeout] ms to wait for an answer.
 * @param {number} [options.filesDelay] ms to wait before sending files.
 * @returns {LangClient}
 */
export function startLangClient({
  createWorker = (url) => new Worker(url, { type: "module" }),
  timeout = ANSWER_TIMEOUT_MS,
  filesDelay = FILES_DELAY_MS,
} = {}) {
  let ready = false;
  /** @type {(value: boolean) => void} */
  let settle = () => {};
  const readiness = new Promise((resolve) => {
    settle = resolve;
  });
  let failed = false;
  let nextId = 1;
  /** @type {Map<number, (result: any) => void>} */
  const waiting = new Map();
  /** @type {Record<string, string> | null} Files not sent yet. */
  let files = null;
  let filesTimer = null;

  const worker = createWorker(WORKER_URL);
  worker.onmessage = ({ data }) => {
    if (data.type === FromLangWorker.READY) {
      ready = true;
      settle(true);
      sendFiles();
    } else if (data.type === FromLangWorker.FAILED) {
      failed = true;
      settle(false);
      console.warn(`IDE hints: Jedi did not start, static hints only: ${data.error}`);
    } else if (data.type === FromLangWorker.ANSWER) {
      waiting.get(data.id)?.(data.result);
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
    clearTimeout(filesTimer);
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
      clearTimeout(filesTimer);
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
        function finish(result) {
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
      clearTimeout(filesTimer);
      worker.terminate();
      for (const resolve of waiting.values()) {
        resolve(null);
      }
    },
  };
}
