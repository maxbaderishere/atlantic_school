// The Blockly workspace of the page: where the student builds the program.

import { BLOCKLY_URL } from "../config.js";

/** A new program: one "when run", for the student to stack blocks under. */
export const STARTER = { blocks: { languageVersion: 0, blocks: [{ type: "mc_when_run", x: 40, y: 40 }] } };

/**
 * Opens the workspace in the container.
 * @param {any} Blockly Blockly with the McConstructor blocks installed.
 * @param {HTMLElement} container Sized by CSS; the workspace follows its size.
 * @param {{ toolbox: object, onChange: () => void, state?: object }} options
 *   onChange: the program may have changed; state: the workspace to open (a project's
 *   `workspace`), a new program when omitted or when it cannot be loaded.
 * @returns {any} The workspace.
 */
export function createWorkspace(Blockly, container, { toolbox, onChange, state = STARTER }) {
  const workspace = Blockly.inject(container, {
    toolbox,
    // Blockly's sprites and sounds from the same CDN: under COEP they need CORP headers
    media: `${BLOCKLY_URL}media/`,
    renderer: "zelos",
    trashcan: true,
    zoom: { controls: true, wheel: true, startScale: 0.9 },
    grid: { spacing: 24, length: 3, colour: "#d8d8d8", snap: true },
  });
  // Blocks lying apart from "when run" do not run: show them greyed out
  workspace.addChangeListener(Blockly.Events.disableOrphans);
  try {
    Blockly.serialization.workspaces.load(state, workspace);
  } catch {
    Blockly.serialization.workspaces.load(STARTER, workspace);
  }

  workspace.addChangeListener((event) => {
    if (!event.isUiEvent) {
      onChange();
    }
  });
  // The container changes size with the window and when the Python panel opens
  new ResizeObserver(() => Blockly.svgResize(workspace)).observe(container);
  return workspace;
}

/**
 * Replaces the program in the workspace, for example with a saved project's. When the state cannot
 * be loaded, the workspace gets its program back and the error is thrown. Undo starts over.
 * @param {any} Blockly
 * @param {any} workspace
 * @param {object} state Blockly.serialization.workspaces.save() of a workspace.
 */
export function replaceWorkspace(Blockly, workspace, state) {
  const before = Blockly.serialization.workspaces.save(workspace);
  try {
    Blockly.serialization.workspaces.load(state, workspace);
  } catch (err) {
    Blockly.serialization.workspaces.load(before, workspace);
    throw err;
  } finally {
    workspace.clearUndo();
  }
}
