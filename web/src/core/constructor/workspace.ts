// The Blockly workspace of the page: where the student builds the program.
// createWorkspace (inject, media from the CDN, ResizeObserver) moves here in phase 6.

import type * as BlocklyModule from "blockly";
import type { BlocklyJson } from "./define.ts";

/** A new program: one "when run", for the student to stack blocks under. */
export const STARTER = { blocks: { languageVersion: 0, blocks: [{ type: "mc_when_run", x: 40, y: 40 }] } };

/**
 * Replaces the program in the workspace, for example with a saved project's. When the state cannot
 * be loaded, the workspace gets its program back and the error is thrown. Undo starts over.
 * @param state Blockly.serialization.workspaces.save() of a workspace.
 */
export function replaceWorkspace(
  Blockly: typeof BlocklyModule,
  workspace: BlocklyModule.Workspace,
  state: BlocklyJson,
): void {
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
