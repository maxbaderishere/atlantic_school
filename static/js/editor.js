// Monaco editor and file tabs.
// One Monaco model per file; tabs switch models. getFiles() -> { "main.py": "..." } for the runner.
// For now there is a single tab, main.py; the model already supports more.
//
// Loading under COEP require-corp:
//   - vs/loader.js from MONACO_URL with crossorigin="anonymous" (CORS mode); the scripts it loads
//     next pass because jsDelivr sends Cross-Origin-Resource-Policy: cross-origin.
//   - Monaco's own web workers: editor.main (0.58) sets MonacoEnvironment.getWorker itself and starts
//     them from a same-origin blob: URL that importScripts the CDN file, so nothing to do here.
//
// Later: save files to localStorage.

import { MONACO_URL } from "./config.js";
import { ENTRY_FILE } from "./protocol.js";

const STARTER_CODE = `# Напиши программу и нажми «Запустить» (Ctrl+Enter)
pos = get_player_pos("Steve")
print(pos)
`;

/** @type {any} The global `monaco` once loaded. */
let monaco = null;
/** @type {any} The editor instance. */
let editor = null;
/** @type {Map<string, any>} File name -> Monaco model, in tab order. */
const models = new Map();
/** @type {HTMLElement | null} */
let tabsBar = null;

/**
 * Loads Monaco and opens the editor with the entry file.
 * @param {HTMLElement} container Where the editor goes.
 * @param {HTMLElement} tabs Where the file tabs go.
 * @param {{ onRun?: () => void }} [actions] onRun is bound to Ctrl+Enter.
 * @returns {Promise<void>} Rejects when Monaco cannot be loaded.
 */
export async function createEditor(container, tabs, actions = {}) {
  monaco = await loadMonaco();
  tabsBar = tabs;

  addFile(ENTRY_FILE, STARTER_CODE);
  editor = monaco.editor.create(container, {
    model: models.get(ENTRY_FILE),
    theme: "vs-dark",
    fontSize: 15,
    minimap: { enabled: false },
    automaticLayout: true, // follows the container when the window is resized
    scrollBeyondLastLine: false,
    tabSize: 4,
    insertSpaces: true,
  });
  if (actions.onRun) {
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, actions.onRun);
  }
  renderTabs();
}

/** @returns {Record<string, string>} File name -> current text, for the runner. */
export function getFiles() {
  const files = {};
  for (const [name, model] of models) {
    files[name] = model.getValue();
  }
  return files;
}

/**
 * Adds a file with its own model; the editor keeps its undo history per file.
 * @param {string} name File name, such as "main.py".
 * @param {string} text Initial text.
 */
function addFile(name, text) {
  const uri = monaco.Uri.file(name);
  models.set(name, monaco.editor.createModel(text, "python", uri));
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

/** Redraws the tab bar; the open file's tab is marked active. */
function renderTabs() {
  const current = editor?.getModel();
  const buttons = [...models].map(([name, model]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tab";
    button.textContent = name;
    button.classList.toggle("active", model === current);
    button.addEventListener("click", () => openFile(name));
    return button;
  });
  tabsBar.replaceChildren(...buttons);
}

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
