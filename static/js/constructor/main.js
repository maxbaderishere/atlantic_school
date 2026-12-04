// Entry point of McConstructor (/blocks): the shared page shell (app-shell.js) with Blockly.
// The blocks become Python (registry.js), which runs in the same worker and through the same
// `mc` module as the Python IDE: the page sends it as main.py.

import { startPage } from "../app-shell.js";
import { ENTRY_FILE } from "../protocol.js";
import { loadBlockly } from "./blockly-loader.js";
import { createCodeView } from "./code-view.js";
import { DEFAULT_LOCALE } from "./i18n.js";
import { BLOCKS, installBlocks, workspaceToPython } from "./registry.js";
import { buildToolbox } from "./toolbox.js";
import { createWorkspace } from "./workspace.js";

const locale = DEFAULT_LOCALE;

/** @type {import("./registry.js").BlocklyKit | null} */
let kit = null;
let workspace = null;

/** @returns {string} The program of the workspace. */
const toPython = () => workspaceToPython(workspace, kit.generator);

await startPage({
  async load({ onRun }) {
    kit = await loadBlockly(locale);
    installBlocks(kit, locale);

    const codeView = createCodeView({
      panel: document.getElementById("code-panel"),
      code: document.getElementById("code"),
      toggle: document.getElementById("show-code"),
      generate: toPython,
    });
    workspace = createWorkspace(kit.Blockly, document.getElementById("blockly"), {
      toolbox: buildToolbox(BLOCKS, locale),
      onChange: codeView.refresh,
    });

    document.addEventListener("keydown", (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        onRun();
      }
    });
  },
  getFiles: () => ({ [ENTRY_FILE]: toPython() }),
});
