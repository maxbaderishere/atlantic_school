// Entry point of the page: connects the editor, the console and the runner to the buttons.
// Runs on the main thread, which never blocks: all Python runs in the worker.
//
// Run is enabled once both Python and the editor are loaded, and while no program runs.
// Stop is enabled while a program runs; after a press it waits for the program to end
// (a request to the server in progress finishes first).

import { requireSession, signOut } from "./auth.js";
import { createEditor, getFiles } from "./editor.js";
import * as output from "./console.js";
import * as runner from "./runner.js";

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

createEditor(document.getElementById("editor"), document.getElementById("tabs"), { onRun: runProgram })
  .then(() => {
    editorReady = true;
    updateButtons();
  })
  .catch((err) => output.error(`Редактор не загрузился: ${err.message ?? err}`));

/** Clears the console and runs the files from the editor. */
function runProgram() {
  if (!canRun()) {
    return;
  }
  output.clear();
  if (runner.run(getFiles())) {
    updateButtons();
  }
}

/** Asks the running program to stop; Stop stays disabled until it ends. */
function stopProgram() {
  if (!runner.isRunning()) {
    return;
  }
  runner.stop();
  stopButton.disabled = true;
  output.system("Остановка…");
}

/** @returns {boolean} True when everything is loaded and no program runs. */
function canRun() {
  return pythonReady && editorReady && !runner.isRunning();
}

/** Brings the buttons in line with the current state. */
function updateButtons() {
  runButton.disabled = !canRun();
  stopButton.disabled = !runner.isRunning();
}
