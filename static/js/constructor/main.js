// Entry point of McConstructor (/blocks): the shared page shell (app-shell.js) with Blockly.
// The blocks become Python (registry.js), which runs in the same worker and through the same
// `mc` module as the Python IDE: the page sends it as main.py.
//
// The page has no console. When the program fails, the error is explained in the student's
// language and shown by itself on the block it came from (errors.js, error-marker.js); an error
// that no block can be found for is shown on the "when run" block. Switching the language reloads
// the page; the workspace survives it as a draft (project.js).
//
// Projects are saved as Blockly's JSON of the workspace (project.js), never as Python: the Python
// is generated again on every run, so a project follows changes to the generators and the language.

import { startPage } from "../app-shell.js";
import { ENTRY_FILE } from "../protocol.js";
import { readLocale } from "../shared/locale.js";
import { uiText } from "../shared/ui-text.js";
import { loadBlockly } from "./blockly-loader.js";
import { createCodeView } from "./code-view.js";
import { createErrorMarker } from "./error-marker.js";
import { explainError, locateError } from "./errors.js";
import { PROJECT_FORMAT, createDraftStore, readProject, toProject } from "./project.js";
import { BLOCK_BY_TYPE, BLOCKS, ENTRY_TYPES, installBlocks, workspaceToProgram } from "./registry.js";
import { buildToolbox } from "./toolbox.js";
import { STARTER, createWorkspace, replaceWorkspace } from "./workspace.js";

const locale = readLocale();
const drafts = createDraftStore();

/** @type {import("./registry.js").BlocklyKit | null} */
let kit = null;
let workspace = null;
/** @type {ReturnType<typeof createErrorMarker> | null} */
let marker = null;
/** @type {import("./program.js").Program | null} The program of the last run: its lines map errors to blocks. */
let lastRun = null;

/** @returns {any} The top "when run" block, for errors that belong to no block. */
const firstEntryBlock = () => workspace.getTopBlocks(true).find((block) => ENTRY_TYPES.has(block.type)) ?? null;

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
    marker = createErrorMarker(kit.Blockly, workspace, uiText(locale).errorTitle);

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
    const block = (blockId ? workspace.getBlockById(blockId) : null) ?? firstEntryBlock();
    const arg = input && block ? BLOCK_BY_TYPE.get(block.type)?.docs[locale]?.args?.[input] : null;
    const message = explainError(details, locale, { arg });
    if (block) {
      marker.show(block.id, block.id === blockId ? input : null, message);
    }
    return { message, technical: `${details.type}: ${details.message}` };
  },

  project: {
    language: PROJECT_FORMAT,
    save: () => toProject(kit.Blockly, workspace),
    open(data) {
      marker.clear();
      replaceWorkspace(kit.Blockly, workspace, readProject(data).workspace);
    },
    reset() {
      marker.clear();
      replaceWorkspace(kit.Blockly, workspace, STARTER);
    },
    onChange(listener) {
      workspace.addChangeListener((event) => {
        if (!event.isUiEvent) {
          listener();
        }
      });
    },
  },

  async beforeLocaleChange() {
    if (workspace) {
      await drafts.save(toProject(kit.Blockly, workspace));
    }
  },
});
