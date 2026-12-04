// Entry point of the Python IDE page: the shared page shell (app-shell.js) with the Monaco editor.

import { startPage } from "./app-shell.js";
import { createEditor, getFiles, onFilesChange, openFiles, resetFiles } from "./editor.js";
import { PYTHON_FORMAT, readPythonProject, toPythonProject } from "./python-project.js";

await startPage({
  load: ({ onRun }) =>
    createEditor(document.getElementById("editor"), document.getElementById("tabs"), { onRun }),
  getFiles,
  project: {
    language: PYTHON_FORMAT,
    save: () => toPythonProject(getFiles()),
    open: (data) => openFiles(readPythonProject(data)),
    reset: resetFiles,
    onChange: onFilesChange,
  },
});
