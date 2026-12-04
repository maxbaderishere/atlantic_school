// Which waiting messages of the language worker are worth the time: Jedi answers one question at a
// time, and while it thinks the student types on. Used by lang-worker.js; no Pyodide here, so the
// tests run it in Node.

import { ToLangWorker } from "../protocol.js";

/**
 * Splits the waiting messages into what to do and what to drop.
 * The newest FILES wins (each one carries every file). Of the questions with the same method only
 * the newest is asked; older ones are stale and get null.
 * @param {any[]} messages Waiting messages, oldest first.
 * @returns {{ files: Record<string, string> | null, asks: any[], stale: any[] }} asks in arrival order.
 */
export function pickLatest(messages) {
  let files = null;
  /** @type {Map<string, any>} method -> newest question */
  const newest = new Map();
  const stale = [];
  for (const message of messages) {
    if (message.type === ToLangWorker.FILES) {
      files = message.files;
    } else if (message.type === ToLangWorker.ASK) {
      const older = newest.get(message.method);
      if (older) {
        stale.push(older);
      }
      newest.set(message.method, message);
    }
  }
  const asks = [...newest.values()].sort((a, b) => a.id - b.id);
  return { files, asks, stale };
}
