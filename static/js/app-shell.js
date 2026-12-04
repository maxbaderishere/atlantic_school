// What every editor page shares: sign-in, the console, the Run and Stop buttons, the runner and
// the interface language. A page (the Python IDE, McConstructor) brings only its editor: how to
// load it and how to turn it into files for the worker, plus optional hooks.
// Runs on the main thread, which never blocks: Python runs in the worker.
//
// Run is enabled once both Python and the editor are loaded, and while no program runs.
// Stop is enabled while a program runs; after a press it waits for the program to end
// (a request to the server in progress finishes first).

import { requireSession, signOut } from "./auth.js";
import * as output from "./console.js";
import * as runner from "./runner.js";
import { readLocale } from "./shared/locale.js";
import { mountLocaleSwitcher } from "./shared/locale-switcher.js";
import { applyPageTexts, fillIn, uiText } from "./shared/ui-text.js";

/**
 * @typedef {object} ExplainedError
 * @property {string} message What the student reads instead of the traceback.
 * @property {string} [technical] The Python error itself, shown below in a quieter line.
 */

/**
 * @typedef {object} EditorPage
 * @property {(actions: { onRun: () => void }) => Promise<void>} load
 *   Opens the editor; onRun is for the editor's own shortcut. Rejects when the editor cannot load.
 * @property {() => Record<string, string>} getFiles File name -> source code of the program to run.
 * @property {() => void} [onRunStart] A run starts: clear marks of the last one.
 * @property {(error: string, details: import("./protocol.js").ErrorDetails | null) => ExplainedError | null} [explainError]
 *   The program failed: what to show instead of the traceback, or null for the traceback.
 * @property {() => void | Promise<void>} [beforeLocaleChange]
 *   The page reloads in another language: keep the work in progress.
 */

/**
 * Signs the page in and connects the editor, the console and the runner to the buttons.
 * Expects the elements #run, #stop, #user, #logout and #console on the page; a #locale select,
 * when there is one, becomes the language switcher.
 * @param {EditorPage} page
 * @returns {Promise<void>} Resolves once the page is signed in and its parts are started.
 */
export async function startPage(page) {
  const locale = readLocale();
  const text = uiText(locale);
  applyPageTexts(document, locale);

  const runButton = document.getElementById("run");
  const stopButton = document.getElementById("stop");

  // Not signed in: requireSession opens the login page and never returns
  const session = await requireSession();
  document.getElementById("user").textContent = `${session.user.username} · ${session.user.mc_nick}`;
  document.getElementById("logout").addEventListener("click", signOut);

  const switcher = document.getElementById("locale");
  if (switcher) {
    mountLocaleSwitcher(switcher, locale, { beforeChange: page.beforeLocaleChange });
  }

  let pythonReady = false;
  let editorReady = false;

  output.initConsole(document.getElementById("console"));
  output.system(text.loadingPython);

  /** @returns {boolean} True when everything is loaded and no program runs. */
  const canRun = () => pythonReady && editorReady && !runner.isRunning();

  /** Brings the buttons in line with the current state. */
  const updateButtons = () => {
    runButton.disabled = !canRun();
    stopButton.disabled = !runner.isRunning();
  };

  /** Clears the console and runs the page's program. */
  const runProgram = () => {
    if (!canRun()) {
      return;
    }
    output.clear();
    page.onRunStart?.();
    if (runner.run(page.getFiles())) {
      updateButtons();
    }
  };

  /** Asks the running program to stop; Stop stays disabled until it ends. */
  const stopProgram = () => {
    if (!runner.isRunning()) {
      return;
    }
    runner.stop();
    stopButton.disabled = true;
    output.system(text.stopping);
  };

  /** Shows a failed run: the page's explanation when it has one, else the traceback. */
  const showError = (error, details) => {
    const explained = page.explainError?.(error, details) ?? null;
    if (!explained) {
      output.error(error);
      return;
    }
    output.error(explained.message);
    if (explained.technical) {
      output.system(fillIn(text.pythonDetails, { error: explained.technical }));
    }
  };

  runButton.addEventListener("click", runProgram);
  stopButton.addEventListener("click", stopProgram);

  const started = runner.start({
    token: session.accessToken,
    onReady() {
      pythonReady = true;
      output.system(text.pythonReady);
      updateButtons();
    },
    onStdout: (chunk) => output.write(chunk, "stdout"),
    onStderr: (chunk) => output.write(chunk, "stderr"),
    onError: showError,
    onStopped: () => output.system(text.stopped),
    onDone: updateButtons,
  });
  if (!started) {
    output.system(text.runUnavailable);
  }

  page.load({ onRun: runProgram })
    .then(() => {
      editorReady = true;
      updateButtons();
    })
    .catch((err) => output.error(fillIn(text.editorFailed, { error: err.message ?? err })));
}
