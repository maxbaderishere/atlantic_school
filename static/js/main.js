// Entry point of the Python IDE page: the shared page shell (app-shell.js) with the Monaco editor.

import { startPage } from "./app-shell.js";
import { createEditor, getFiles } from "./editor.js";

await startPage({
  load: ({ onRun }) =>
    createEditor(document.getElementById("editor"), document.getElementById("tabs"), { onRun }),
  getFiles,
});
