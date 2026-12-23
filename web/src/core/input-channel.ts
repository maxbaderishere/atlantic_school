// How the answer to Python's input() gets from the page to the worker: memory both sides share.
// The worker is blocked while the student types, so it cannot receive a message: it sleeps on the
// state word with Atomics.wait, and the page writes the answer next to it and wakes it.
//
//   Int32 state | Int32 length of the answer in bytes | the answer in UTF-8
//
//   worker: IDLE -> ASKING, tells the page the question, sleeps
//   page:   ASKING -> ANSWERED (the student answered) or CANCELLED (Stop), wakes the worker
//   worker: takes the answer -> IDLE

const IDLE = 0;
const ASKING = 1;
const ANSWERED = 2;
const CANCELLED = 3;

const STATE = 0;
const LENGTH = 1;
const HEADER_BYTES = 8;
/** UTF-8 needs at most this many bytes for one unit of a JS string. */
const MAX_BYTES_PER_CHAR = 3;

/** The longest answer; the rest is cut off. */
export const MAX_ANSWER_LENGTH = 1000;

/** Memory for one question at a time; the page creates it and sends it to the worker. */
export function createInputBuffer(): SharedArrayBuffer {
  return new SharedArrayBuffer(HEADER_BYTES + MAX_ANSWER_LENGTH * MAX_BYTES_PER_CHAR);
}

/**
 * Worker side: asks and sleeps until the page answers.
 * @param tellPage Sends the question to the page.
 * @param isStopped Whether Stop was already pressed: its wake-up may have come before the question.
 * @returns The answer; undefined (None in Python) after Stop.
 */
export function waitForAnswer(
  buffer: SharedArrayBuffer,
  tellPage: () => void,
  isStopped: () => boolean,
): string | undefined {
  const header = new Int32Array(buffer, 0, 2);
  Atomics.store(header, STATE, ASKING);
  if (!isStopped()) {
    tellPage();
    Atomics.wait(header, STATE, ASKING);
  }
  if (Atomics.exchange(header, STATE, IDLE) !== ANSWERED) return undefined;
  // slice() copies: TextDecoder does not read shared memory
  return new TextDecoder().decode(new Uint8Array(buffer, HEADER_BYTES, header[LENGTH]).slice());
}

/** Page side: whether the worker still waits for an answer. */
export function isAsking(buffer: SharedArrayBuffer): boolean {
  return Atomics.load(new Int32Array(buffer), STATE) === ASKING;
}

/**
 * Page side: gives the answer and wakes the worker.
 * @returns False when nothing was asked.
 */
export function giveAnswer(buffer: SharedArrayBuffer, text: string): boolean {
  if (!isAsking(buffer)) return false;
  const bytes = new TextEncoder().encode(text.slice(0, MAX_ANSWER_LENGTH));
  new Uint8Array(buffer, HEADER_BYTES).set(bytes);
  const header = new Int32Array(buffer, 0, 2);
  header[LENGTH] = bytes.length;
  Atomics.store(header, STATE, ANSWERED);
  Atomics.notify(header, STATE);
  return true;
}

/** Page side: takes the question back, if there is one, and wakes the worker. */
export function cancelQuestion(buffer: SharedArrayBuffer): void {
  const header = new Int32Array(buffer, 0, 2);
  Atomics.compareExchange(header, STATE, ASKING, CANCELLED);
  Atomics.notify(header, STATE);
}
