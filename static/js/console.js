// Output panel: stdout, stderr, the student's tracebacks and system lines ("Running...", "Stopped").
// Appends text nodes (never innerHTML: the output is the student's text), caps the line count,
// keeps scrolled to the bottom.
//
// A `while True: print(...)` loop sends thousands of chunks a second, so chunks are queued
// and added once per animation frame, in one DocumentFragment.

/** Oldest entries are removed past this count, so a long run does not eat the page's memory. */
const MAX_ENTRIES = 2000;
/** Within this many pixels of the bottom the panel counts as "at the bottom" and follows new output. */
const STICK_DISTANCE = 30;

/** @typedef {"stdout" | "stderr" | "error" | "system"} OutputKind */

/** @type {HTMLElement | null} */
let panel = null;
/** @type {{ text: string, kind: OutputKind }[]} */
let queue = [];
let frameRequested = false;

/**
 * Binds the module to its element; call once, before any output.
 * @param {HTMLElement} element The console panel.
 */
export function initConsole(element) {
  panel = element;
  panel.setAttribute("role", "log");
  panel.setAttribute("aria-live", "polite");
}

/**
 * Adds output of the program.
 * @param {string} text A chunk, usually one line with its "\n".
 * @param {OutputKind} [kind]
 */
export function write(text, kind = "stdout") {
  queue.push({ text, kind });
  if (!frameRequested) {
    frameRequested = true;
    requestAnimationFrame(flush);
  }
}

/**
 * Adds a message of the IDE itself, on its own line.
 * @param {string} text
 */
export function system(text) {
  write(`${text}\n`, "system");
}

/**
 * Adds an error: a traceback or a failure of the IDE, on its own line.
 * @param {string} text
 */
export function error(text) {
  write(text.endsWith("\n") ? text : `${text}\n`, "error");
}

/** Empties the panel, output still queued included. */
export function clear() {
  queue = [];
  panel.replaceChildren();
}

/** Adds the queued chunks, trims old entries and follows the bottom if the reader was there. */
function flush() {
  frameRequested = false;
  const atBottom = panel.scrollHeight - panel.scrollTop - panel.clientHeight <= STICK_DISTANCE;

  const fragment = document.createDocumentFragment();
  for (const { text, kind } of queue.splice(0)) {
    const entry = document.createElement("span");
    entry.className = `out-${kind}`;
    entry.textContent = text;
    fragment.appendChild(entry);
  }
  panel.appendChild(fragment);

  while (panel.childElementCount > MAX_ENTRIES) {
    panel.firstElementChild.remove();
  }
  if (atBottom) {
    panel.scrollTop = panel.scrollHeight;
  }
}
