// Which waiting messages of the language worker are worth the time: Jedi answers one question at a
// time, and while it thinks the student types on. Used by lang-worker.js; no Pyodide here, so the
// tests run it in Node.

import { ToLangWorker } from "../protocol.ts";

/** ToLangWorker.FILES: the project's files. */
export interface FilesMessage {
  type: typeof ToLangWorker.FILES;
  files: Record<string, string>;
}

/** ToLangWorker.ASK: a question for Jedi. */
export interface AskMessage {
  type: typeof ToLangWorker.ASK;
  id: number;
  method: string;
  args: unknown;
}

/** A message that waits in the language worker's queue. */
export type LangMessage = FilesMessage | AskMessage;

/**
 * Splits the waiting messages into what to do and what to drop.
 * The newest FILES wins (each one carries every file). Of the questions with the same method only
 * the newest is asked; older ones are stale and get null.
 * @param messages Waiting messages, oldest first.
 * @returns asks in arrival order.
 */
export function pickLatest(messages: LangMessage[]): {
  files: Record<string, string> | null;
  asks: AskMessage[];
  stale: AskMessage[];
} {
  let files: Record<string, string> | null = null;
  /** method -> newest question */
  const newest = new Map<string, AskMessage>();
  const stale: AskMessage[] = [];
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
