// Monaco editor and file tabs.
// One Monaco model per file, so each keeps its own undo history; tabs switch models.
// getFiles() -> { "main.py": "...", "house.py": "..." } for the runner and the project.
//
// Files: "+" adds one, each tab but main.py can be renamed and deleted. A name is typed in place of
// the tab and checked against the API's rules (python-project.js checkFileName) before it is used.
// main.py comes first and stays. Run runs the open file (getOpenFile()), main.py by default.
//
// Loading under COEP require-corp:
//   - vs/loader.js from MONACO_URL with crossorigin="anonymous" (CORS mode); the scripts it loads
//     next pass because jsDelivr sends Cross-Origin-Resource-Policy: cross-origin.
//   - Monaco's own web workers: editor.main (0.58) sets MonacoEnvironment.getWorker itself and starts
//     them from a same-origin blob: URL that importScripts the CDN file, so nothing to do here.
//
// Projects: openFiles() replaces the files with a saved project's, resetFiles() starts over,
// onFilesChange() tells the page about every edit (shared/project-session.js saves them).

import { MONACO_URL } from "./config.js";
import { ENTRY_FILE } from "./protocol.js";
import { FALLBACK_RULES, checkFileName } from "./python-project.js";
import { watchMistakes } from "./ide/diagnostics.js";
import { useMcApi } from "./ide/completion.js";
import { registerHints } from "./ide/hints.js";
import { loadMcApi } from "./ide/mc-api.js";
import { startLangClient } from "./ide/lang-client.js";
import { fillIn } from "./shared/ui-text.js";

const STARTER_CODE = `# Напиши программу и нажми «Старт» (Ctrl+Enter)
mc.player.message("Hello, world!")
`;

/** @type {any} The global `monaco` once loaded. */
let monaco = null;
/** @type {any} The editor instance. */
let editor = null;
/** @type {Map<string, any>} File name -> Monaco model, in tab order. */
const models = new Map();
/** @type {HTMLElement | null} */
let tabsBar = null;
/** @type {import("./ide/lang-client.js").LangClient | null} Jedi for the hints, in its own worker. */
let jedi = null;
/** @type {(() => void)[]} Called on every edit of any file and when files are added, renamed or deleted. */
const changeListeners = [];
/** @type {Record<string, string>} Interface texts (shared/ui-text.js). */
let text = {};
/** @type {import("./python-project.js").PythonRules} */
let rules = FALLBACK_RULES;
/** @type {{ kind: "new" } | { kind: "rename", name: string } | null} The name being typed. */
let editing = null;

/**
 * Loads Monaco and opens the editor with the entry file.
 * @param {HTMLElement} container Where the editor goes.
 * @param {HTMLElement} tabs Where the file tabs go.
 * @param {object} options
 * @param {() => void} [options.onRun] Bound to Ctrl+Enter.
 * @param {Record<string, string>} options.text Interface texts of the page's language.
 * @param {import("./shared/locale.js").Locale} options.locale Language of the hints (ide/hints.js).
 * @param {Promise<import("./python-project.js").PythonRules>} [options.rules] What file names may be.
 * @returns {Promise<void>} Rejects when Monaco cannot be loaded.
 */
export async function createEditor(container, tabs, { onRun, text: texts, locale, rules: rulesLoaded }) {
  text = texts;
  // What mc offers comes from the server (built from pylib/atlantic_school); without it Jedi still knows mc
  const mcApi = loadMcApi().then(useMcApi, (error) => console.warn("IDE hints without the mc manifest:", error));
  [monaco, rules] = await Promise.all([loadMonaco(), rulesLoaded ?? FALLBACK_RULES, mcApi]);
  tabsBar = tabs;
  // Jedi loads in its own worker in the background; until then the hints are the static ones
  jedi = startLangClient();
  onFilesChange(() => jedi.setFiles(getFiles()));
  registerHints(monaco, { locale, jedi, sources: () => [...models.values()].map((model) => model.getValue()) });

  addFile(ENTRY_FILE, STARTER_CODE);
  monaco.editor.defineTheme(THEME_NAME, THEME);
  editor = monaco.editor.create(container, {
    model: models.get(ENTRY_FILE),
    theme: THEME_NAME,
    fontFamily: '"JetBrains Mono Variable", Consolas, "Cascadia Mono", monospace',
    fontSize: 15,
    lineHeight: 22,
    minimap: { enabled: false },
    automaticLayout: true, // follows the container when the window is resized
    scrollBeyondLastLine: false,
    tabSize: 4,
    insertSpaces: true,
    // Words of every file come from ide/hints.js; Monaco's own would repeat them
    wordBasedSuggestions: "off",
    quickSuggestions: { other: true, comments: false, strings: true }, // strings: mode="replace"
  });
  if (onRun) {
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, onRun);
  }
  renderTabs();
  jedi.setFiles(getFiles());
  watchMistakes(monaco, editor, { jedi, locale }); // underlines before a run (ide/diagnostics.js)
}

/** @returns {Record<string, string>} File name -> current text, for the runner. */
export function getFiles() {
  const files = {};
  for (const [name, model] of models) {
    files[name] = model.getValue();
  }
  return files;
}

/** @returns {string} Name of the file open in the editor: the one Run runs. */
export function getOpenFile() {
  const current = editor?.getModel();
  for (const [name, model] of models) {
    if (model === current) {
      return name;
    }
  }
  return ENTRY_FILE;
}

/**
 * Replaces all files, for example with a saved project's, and opens main.py.
 * @param {Record<string, string>} files File name -> text; must contain the entry file.
 */
export function openFiles(files) {
  for (const model of models.values()) {
    model.dispose();
  }
  models.clear();
  editing = null;
  addFile(ENTRY_FILE, files[ENTRY_FILE]);
  for (const name of Object.keys(files).filter((name) => name !== ENTRY_FILE).sort()) {
    addFile(name, files[name]);
  }
  openFile(ENTRY_FILE);
  jedi?.setFiles(getFiles());
}

/** Starts a new program: only main.py with the starter code. */
export function resetFiles() {
  openFiles({ [ENTRY_FILE]: STARTER_CODE });
}

/**
 * @param {() => void} listener Called after every edit of any file.
 */
export function onFilesChange(listener) {
  changeListeners.push(listener);
}

/**
 * Adds a file with its own model; the editor keeps its undo history per file.
 * @param {string} name File name, such as "main.py".
 * @param {string} source Initial text.
 */
function addFile(name, source) {
  const uri = monaco.Uri.file(name);
  const model = monaco.editor.createModel(source, "python", uri);
  model.onDidChangeContent(notifyChange);
  models.set(name, model);
}

/**
 * Shows the file in the editor.
 * @param {string} name A name from `models`.
 */
function openFile(name) {
  editor.setModel(models.get(name));
  renderTabs();
  editor.focus();
}

const notifyChange = () => changeListeners.forEach((listener) => listener());

/**
 * Uses a typed name: adds the new file or renames one. A bad name keeps the field open and says why.
 * @param {string} typed
 * @param {HTMLElement} errorLine Where to say why the name cannot be used.
 */
function commitName(typed, errorLine) {
  if (!editing) {
    return;
  }
  const renaming = editing.kind === "rename" ? editing.name : null;
  const check = checkFileName(typed, [...models.keys()], rules, renaming);
  if ("error" in check) {
    errorLine.textContent = describeNameError(check);
    return;
  }
  editing = null;
  if (renaming === null) {
    addFile(check.name, "");
    openFile(check.name);
    notifyChange();
  } else if (check.name !== renaming) {
    renameFile(renaming, check.name);
    notifyChange();
  } else {
    renderTabs();
  }
}

/**
 * @param {Exclude<import("./python-project.js").FileNameCheck, { name: string }>} check
 * @returns {string}
 */
function describeNameError(check) {
  switch (check.error) {
    case "reserved": return fillIn(text.fileNameReserved, { module: check.module });
    case "exists": return text.fileExists;
    case "too_many": return fillIn(text.tooManyFiles, { max: rules.max_files });
    case "entry": return text.entryFileFixed;
    default: return text.fileNameBad;
  }
}

/**
 * Gives a file a new name in the same place among the tabs. Its model is replaced (Monaco names a
 * model by its URI), so the undo history of the file starts over.
 * @param {string} from
 * @param {string} to
 */
function renameFile(from, to) {
  const old = models.get(from);
  const wasOpen = editor.getModel() === old;
  const entries = [...models];
  models.clear();
  for (const [name, model] of entries) {
    if (name === from) {
      addFile(to, model.getValue());
    } else {
      models.set(name, model);
    }
  }
  if (wasOpen) {
    editor.setModel(models.get(to));
  }
  old.dispose();
  renderTabs();
}

/**
 * Deletes a file after the student confirms; main.py cannot be deleted.
 * @param {string} name
 */
function deleteFile(name) {
  if (name === ENTRY_FILE || !globalThis.confirm(fillIn(text.confirmDeleteFile, { name }))) {
    return;
  }
  const model = models.get(name);
  models.delete(name);
  if (editor.getModel() === model) {
    editor.setModel(models.get(ENTRY_FILE));
  }
  model.dispose();
  renderTabs();
  notifyChange();
}

/** Starts typing a name: for a new file, or a new name of the file. */
function startEditing(next) {
  editing = next;
  renderTabs();
}

/**
 * Makes an element.
 * @param {string} tag
 * @param {Record<string, any>} [props]
 * @param {Node[]} [children]
 * @returns {HTMLElement}
 */
function h(tag, props = {}, children = []) {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
}

/** Redraws the tab bar: the files (the open one marked), "+", or the field for a name being typed. */
function renderTabs() {
  const current = editor?.getModel();
  const items = [];
  let field = null;
  for (const [name, model] of models) {
    if (editing?.kind === "rename" && editing.name === name) {
      field = nameField(name);
      items.push(field);
    } else {
      items.push(fileTab(name, model === current));
    }
  }
  if (editing?.kind === "new") {
    field = nameField("");
    items.push(field);
  } else {
    items.push(h("button", {
      type: "button", className: "tab-add", textContent: "+", title: text.newFile,
      ariaLabel: text.newFile, onclick: () => startEditing({ kind: "new" }),
    }));
  }
  tabsBar.replaceChildren(...items);
  const input = field?.querySelector("input");
  if (input) {
    input.focus();
    input.setSelectionRange(0, input.value.replace(/\.py$/, "").length); // the name without .py
  }
}

/**
 * The tab of a file: its name opens it; all but main.py have rename and delete buttons.
 * @param {string} name
 * @param {boolean} active
 * @returns {HTMLElement}
 */
function fileTab(name, active) {
  const isEntry = name === ENTRY_FILE;
  const tab = h("div", { className: "tab" }, [
    h("button", {
      type: "button", className: "tab-name", textContent: name,
      title: isEntry ? text.entryFile : "", onclick: () => openFile(name),
    }),
  ]);
  tab.classList.toggle("active", active);
  tab.classList.toggle("entry", isEntry);
  if (!isEntry) {
    tab.append(
      h("button", {
        type: "button", className: "tab-action", textContent: "✎", title: text.renameFile,
        ariaLabel: text.renameFile, onclick: () => startEditing({ kind: "rename", name }),
      }),
      h("button", {
        type: "button", className: "tab-action", textContent: "×", title: text.deleteFile,
        ariaLabel: text.deleteFile, onclick: () => deleteFile(name),
      }),
    );
  }
  return tab;
}

/**
 * A field in place of a tab for typing a file name. Enter uses it, Escape or leaving it cancels.
 * @param {string} initial The current name when renaming, "" for a new file.
 * @returns {HTMLElement}
 */
function nameField(initial) {
  const errorLine = h("span", { className: "tab-error", role: "alert" });
  const input = /** @type {HTMLInputElement} */ (h("input", {
    type: "text", className: "tab-input", value: initial, placeholder: text.fileNamePlaceholder,
    spellcheck: false, autocomplete: "off", maxLength: 40, ariaLabel: initial ? text.renameFile : text.newFile,
  }));
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commitName(input.value, errorLine);
    } else if (event.key === "Escape") {
      event.preventDefault();
      startEditing(null);
    }
  });
  // Also fires when the field is removed on Enter: `editing` is already null then
  input.addEventListener("blur", () => {
    if (editing) {
      startEditing(null);
    }
  });
  return h("div", { className: "tab editing" }, [input, errorLine]);
}

/** The editor's theme: the stone and meaning colours of static/css/school.css (docs/design.md). */
const THEME_NAME = "school";
const THEME = {
  base: "vs-dark",
  inherit: true,
  rules: [
    { token: "keyword", foreground: "8ab0ff" }, // lapis
    { token: "string", foreground: "7cc26a" }, // grass
    { token: "number", foreground: "f5c75a" }, // gold
    { token: "comment", foreground: "6b7785", fontStyle: "italic" },
  ],
  colors: {
    "editor.background": "#222933",
    "editor.foreground": "#e8edf2",
    "editorLineNumber.foreground": "#6b7785",
    "editorLineNumber.activeForeground": "#e8edf2",
    "editor.lineHighlightBackground": "#2c3440",
    "editor.selectionBackground": "#3567c866",
    "editorCursor.foreground": "#f5c75a",
    "editorIndentGuide.background1": "#2c3440",
    "editorWidget.background": "#1b2129",
    "editorWidget.border": "#3b4552",
    "editorSuggestWidget.selectedBackground": "#3b4552",
  },
};

/**
 * Loads Monaco's AMD build from the CDN.
 * @returns {Promise<any>} The global `monaco`.
 */
function loadMonaco() {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `${MONACO_URL}vs/loader.js`;
    script.crossOrigin = "anonymous";
    script.onerror = () => reject(new Error(`Could not load ${script.src}`));
    script.onload = () => {
      globalThis.require.config({ paths: { vs: `${MONACO_URL}vs` } });
      globalThis.require(["vs/editor/editor.main"], () => resolve(globalThis.monaco), reject);
    };
    document.head.appendChild(script);
  });
}
