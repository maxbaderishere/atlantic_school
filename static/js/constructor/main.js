// Entry point of McConstructor (/blocks): the shared page shell (app-shell.js) with Blockly.
// The blocks become Python (registry.js), which runs in the same worker and through the same
// `mc` module as the Python IDE: the page sends it as main.py.
//
// When the program fails, the error is explained in the student's language and the block it came
// from is pointed at (errors.js, error-marker.js). Switching the language reloads the page; the
// workspace survives it as a draft (project.js).

import { startPage } from "../app-shell.js";
import { ENTRY_FILE } from "../protocol.js";
import { readLocale } from "../shared/locale.js";
import { uiText } from "../shared/ui-text.js";
import { loadBlockly } from "./blockly-loader.js";
import { createCodeView } from "./code-view.js";
import { createErrorMarker } from "./error-marker.js";
import { explainError, locateError } from "./errors.js";
import { createDraftStore, toProject } from "./project.js";
import { BLOCK_BY_TYPE, BLOCKS, installBlocks, workspaceToProgram } from "./registry.js";
import { buildToolbox } from "./toolbox.js";
import { createWorkspace } from "./workspace.js";

const locale = readLocale();
const drafts = createDraftStore();

/** @type {import("./registry.js").BlocklyKit | null} */
let kit = null;
let workspace = null;
/** @type {ReturnType<typeof createErrorMarker> | null} */
let marker = null;
/** @type {import("./program.js").Program | null} The program of the last run: its lines map errors to blocks. */
let lastRun = null;

/** @returns {import("./program.js").Program} */
const currentProgram = () => workspaceToProgram(workspace, kit.generator);

await startPage({
  async load({ onRun }) {
    kit = await loadBlockly(locale);
    installBlocks(kit, locale);

    const codeView = createCodeView({
      panel: document.getElementById("code-panel"),
      code: document.getElementById("code"),
      toggle: document.getElementById("show-code"),
      generate: () => currentProgram().code,
      empty: uiText(locale).emptyProgram,
    });
    const draft = await drafts.load();
    workspace = createWorkspace(kit.Blockly, document.getElementById("blockly"), {
      toolbox: buildToolbox(BLOCKS, locale),
      onChange: codeView.refresh,
      ...(draft ? { state: draft.workspace } : {}),
    });
    marker = createErrorMarker(workspace);

    document.addEventListener("keydown", (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        onRun();
      }
    });
  },

  getFiles() {
    lastRun = currentProgram();
    return { [ENTRY_FILE]: lastRun.code };
  },

  onRunStart: () => marker?.clear(),

  explainError(error, details) {
    if (!details || !lastRun) {
      return null; // Python did not start: the message as it is
    }
    const { blockId, input } = locateError(lastRun, details);
    const block = blockId ? workspace.getBlockById(blockId) : null;
    const arg = input ? BLOCK_BY_TYPE.get(block?.type)?.docs[locale]?.args?.[input] : null;
    const message = explainError(details, locale, { arg });
    if (block) {
      marker.show(block.id, input, message);
    }
    return { message, technical: `${details.type}: ${details.message}` };
  },

  async beforeLocaleChange() {
    if (workspace) {
      await drafts.save(toProject(kit.Blockly, workspace));
    }
  },
});
