// Points at the block where the program failed: a warning icon with an open bubble, whose tail
// points at the block, and the block scrolled into view and selected. When the error is about an
// argument and a block of the student's is plugged into that input (a variable, a sum), the
// arrow points at that block instead.

/** Id of our warning among the block's warnings: Blockly keeps one text per id. */
const WARNING_ID = "mc-error";

/**
 * @param {any} workspace A rendered Blockly workspace.
 * @returns {{ show: (blockId: string, input: string | null, text: string) => void, clear: () => void }}
 */
export function createErrorMarker(workspace) {
  /** @type {Set<string>} */
  let marked = new Set();

  const clear = () => {
    for (const id of marked) {
      workspace.getBlockById(id)?.setWarningText(null, WARNING_ID);
    }
    marked = new Set();
  };

  const show = (blockId, input, text) => {
    clear();
    let block = workspace.getBlockById(blockId);
    if (!block) {
      return; // deleted while the program ran
    }
    const plugged = input && block.getInput(input) ? block.getInputTargetBlock(input) : null;
    if (plugged && !plugged.isShadow()) {
      block = plugged;
    }
    block.setWarningText(text, WARNING_ID);
    marked.add(block.id);
    block.select();
    workspace.scrollBoundsIntoView?.(block.getBoundingRectangle());
    const icon = block.getIcon?.("warning");
    // setBubbleVisible returns a promise in recent Blockly; a failed bubble is not worth an error
    Promise.resolve(icon?.setBubbleVisible(true)).catch(() => {});
  };

  return { show, clear };
}
