// What every editor page shares: sign-in, the console, the Run and Stop buttons and the runner.
// A page (the Python IDE, McConstructor) brings only its editor: how to load it and how to turn
// it into files for the worker. Runs on the main thread, which never blocks: Python runs in the worker.
//
// Run is enabled once both Python and the editor are loaded, and while no program runs.
// Stop is enabled while a program runs; after a press it waits for the program to end
// (a request to the server in progress finishes first).

import { requireSession, signOut } from "./auth.js";
import * as output from "./console.js";
import * as runner from "./runner.js";

/**
 * @typedef {object} EditorPage
 * @property {(actions: { onRun: () => void }) => Promise<void>} load
 *   Opens the editor; onRun is for the editor's own shortcut. Rejects when the editor cannot load.
 * @property {() => Record<string, string>} getFiles File name -> source code of the program to run.
 */

/**
 * Signs the page in and connects the editor, the console and the runner to the buttons.
 * Expects the elements #run, #stop, #user, #logout and #console on the page.
 * @param {EditorPage} page
 * @returns {Promise<void>} Resolves once the page is signed in and its parts are started.
 */
export async function startPage(page) {
  const runButton = document.getElementById("run");
  const stopButton = document.getElementById("stop");

  // Not signed in: requireSession opens the login page and never returns
  const session = await requireSession();
  document.getElementById("user").textContent = `${session.user.username} · ${session.user.mc_nick}`;
  document.getElementById("logout").addEventListener("click", signOut);

  let pythonReady = false;
  let editorReady = false;

  output.initConsole(document.getElementById("console"));
  output.system("Загрузка Python…");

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
    output.system("Остановка…");
  };

  runButton.addEventListener("click", runProgram);
  stopButton.addEventListener("click", stopProgram);

  const started = runner.start({
    token: session.accessToken,
    onReady() {
      pythonReady = true;
      output.system("Python готов. Нажми «Запустить» или Ctrl+Enter.");
      updateButtons();
    },
    onStdout: (text) => output.write(text, "stdout"),
    onStderr: (text) => output.write(text, "stderr"),
    onError: (text) => output.error(text),
    onStopped: () => output.system("Программа остановлена."),
    onDone: updateButtons,
  });
  if (!started) {
    output.system("Запуск программ недоступен: обнови страницу или сообщи учителю.");
  }

  page.load({ onRun: runProgram })
    .then(() => {
      editorReady = true;
      updateButtons();
    })
    .catch((err) => output.error(`Редактор не загрузился: ${err.message ?? err}`));
}
