// What every editor page shares: sign-in, the Run and Stop buttons, the runner, the interface
// language, saved projects (when the page gives a ProjectAdapter), and how the page reports: a console (#console, the Python IDE) and/or a Python status
// dot (#python-status, McConstructor). A page brings only its editor: how to load it and how to
// turn it into files for the worker, plus optional hooks.
// Runs on the main thread, which never blocks: Python runs in the worker.
//
// Run is enabled once both Python and the editor are loaded, and while no program runs.
// Stop is enabled while a program runs; after a press it waits for the program to end
// (a request to the server in progress finishes first).

import { authorizedFetch, requireSession, signOut } from "./auth.js";
import * as output from "./console.js";
import * as runner from "./runner.js";
import { readLocale } from "./shared/locale.js";
import { mountLocaleSwitcher } from "./shared/locale-switcher.js";
import { placeMenu } from "./shared/menu.js";
import { mountProjects } from "./shared/project-panel.js";
import { createProjectsApi } from "./shared/projects-api.js";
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
 * @property {() => string} [getEntry] The file of getFiles() to run; main.py when absent.
 * @property {() => void} [onRunStart] A run starts: clear marks of the last one.
 * @property {(error: string, details: import("./protocol.js").ErrorDetails | null) => ExplainedError | null} [explainError]
 *   The program failed: what to show instead of the traceback, or null for the traceback.
 *   A page without a console shows the error itself (on the block) and may return null.
 * @property {() => void | Promise<void>} [beforeLocaleChange]
 *   The page reloads in another language: keep the work in progress.
 * @property {import("./shared/project-session.js").ProjectAdapter} [project]
 *   How the editor's work becomes a saved project and back; used once load() has resolved.
 *   The page then needs #project and #save in its toolbar.
 */

/** Output when the page has no console. */
const NO_CONSOLE = Object.freeze({ write() {}, system() {}, error() {}, clear() {} });

/**
 * The Python status dot: loading (yellow), ready (green), error (red); its tooltip says why.
 * @param {HTMLElement | null} dot
 * @returns {(state: "loading" | "ready" | "error", tooltip: string) => void}
 */
function statusDot(dot) {
  return (state, tooltip) => {
    if (dot) {
      dot.dataset.state = state;
      dot.title = tooltip;
      dot.setAttribute("aria-label", tooltip);
    }
  };
}

/**
 * Signs the page in and connects the editor and the runner to the buttons.
 * Expects the elements #run, #stop, #user and #logout on the page; #console, #python-status, a
 * #locale select (the language switcher) and #account with #account-name and #account-menu are used
 * when present, #project, #project-menu and its items with page.project.
 * @param {EditorPage} page
 * @returns {Promise<void>} Resolves once the page is signed in and its parts are started.
 */
export async function startPage(page) {
  const locale = readLocale();
  const text = uiText(locale);
  applyPageTexts(document, locale);

  const runButton = document.getElementById("run");
  const stopButton = document.getElementById("stop");
  const setStatus = statusDot(document.getElementById("python-status"));
  setStatus("loading", text.loadingPython);

  // Not signed in: requireSession opens the login page and never returns
  const session = await requireSession();
  document.getElementById("user").textContent = `${session.user.username} · ${session.user.mc_nick}`;
  const accountName = document.getElementById("account-name");
  if (accountName) {
    accountName.textContent = session.user.mc_nick;
    placeMenu(document.getElementById("account"), document.getElementById("account-menu"), "right");
  }
  document.getElementById("logout").addEventListener("click", signOut);

  /** @type {import("./shared/project-session.js").ProjectSession | null} */
  let projects = null;

  const switcher = document.getElementById("locale");
  if (switcher) {
    mountLocaleSwitcher(switcher, locale, {
      async beforeChange() {
        await projects?.beforeReload();
        await page.beforeLocaleChange?.();
      },
    });
  }

  const consolePanel = document.getElementById("console");
  const log = consolePanel ? output : NO_CONSOLE;
  if (consolePanel) {
    output.initConsole(consolePanel);
  }
  log.system(text.loadingPython);

  let pythonReady = false;
  let editorReady = false;

  /** @returns {boolean} True when everything is loaded and no program runs. */
  const canRun = () => pythonReady && editorReady && !runner.isRunning();

  /** Brings the buttons in line with the current state. */
  const updateButtons = () => {
    const running = runner.isRunning();
    const focused = document.activeElement === runButton || document.activeElement === stopButton;
    runButton.disabled = !canRun();
    stopButton.disabled = !running;
    // One place for both: Run while nothing runs, Stop while a program runs
    runButton.hidden = running;
    stopButton.hidden = !running;
    if (focused) {
      (running ? stopButton : runButton).focus();
    }
  };

  /** Clears the last run's output and marks, and runs the page's program. */
  const runProgram = () => {
    if (!canRun()) {
      return;
    }
    log.clear();
    page.onRunStart?.();
    if (runner.run(page.getFiles(), page.getEntry?.())) {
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
    log.system(text.stopping);
  };

  /** Python could not start (or its worker died): the dot turns red and says why. */
  const pythonFailed = (error) => {
    pythonReady = false;
    setStatus("error", fillIn(text.pythonFailed, { error }));
    log.error(error);
    updateButtons();
  };

  /** Shows a failed run: the page's explanation when it has one, else the traceback. */
  const showError = (error, details) => {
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
      log.system(fillIn(text.pythonDetails, { error: explained.technical }));
    }
  };

  runButton.addEventListener("click", runProgram);
  stopButton.addEventListener("click", stopProgram);

  const started = runner.start({
    token: session.accessToken,
    onReady() {
      pythonReady = true;
      setStatus("ready", text.pythonReady);
      log.system(text.pythonReady);
      updateButtons();
    },
    onStdout: (chunk) => log.write(chunk, "stdout"),
    onStderr: (chunk) => log.write(chunk, "stderr"),
    onError: showError,
    onStopped: () => log.system(text.stopped),
    onDone: updateButtons,
  });
  if (!started) {
    // runner.start has already reported why through onError: the dot is red
    log.system(text.runUnavailable);
  }

  page.load({ onRun: runProgram })
    .then(async () => {
      editorReady = true;
      updateButtons();
      if (page.project) {
        projects = await mountProjects({
          adapter: page.project,
          api: createProjectsApi(authorizedFetch(session)),
          userId: session.user.id,
          locale,
          text,
        });
      }
    })
    .catch((err) => {
      const message = fillIn(text.editorFailed, { error: err.message ?? err });
      setStatus("error", message);
      log.error(message);
    });
}
