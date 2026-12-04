// Entry point of the Python IDE page: the shared page shell (app-shell.js) with the Monaco editor.

import { startPage } from "./app-shell.js";
import { createEditor, getFiles, getOpenFile, onFilesChange, openFiles, resetFiles } from "./editor.js";
import { PYTHON_FORMAT, loadPythonRules, readPythonProject, toPythonProject } from "./python-project.js";
import { readLocale } from "./shared/locale.js";
import { uiText } from "./shared/ui-text.js";

const rules = loadPythonRules(); // asked at once, while the page signs in
const locale = readLocale();

await startPage({
  load: ({ onRun }) => createEditor(document.getElementById("editor"), document.getElementById("tabs"), {
    onRun, text: uiText(locale), locale, rules,
  }),
  getFiles,
  getEntry: getOpenFile,
  project: {
    language: PYTHON_FORMAT,
    save: () => toPythonProject(getFiles()),
    open: (data) => openFiles(readPythonProject(data)),
    reset: resetFiles,
    onChange: onFilesChange,
  },
});
