// Shows the error of a run on the block it came from, by itself: a warning icon with its bubble
// open (a title and the explanation, its tail pointing at the block), the block selected and
// scrolled into view. McConstructor has no console: this is where the student reads the error.
// When the error is about an argument and a block of the student's is plugged into that input
// (a variable, a sum), the bubble points at that block instead.

/** Id of our warning among the block's warnings: Blockly keeps one text per id. */
const WARNING_ID = "mc-error";

/** Characters per line in the bubble: Blockly does not wrap its text. */
const LINE_LENGTH = 48;

/**
 * @param {any} Blockly
 * @param {any} workspace A rendered Blockly workspace.
 * @param {string} title First line of the bubble, such as "Ошибка".
 * @returns {{ show: (blockId: string, input: string | null, text: string) => void, clear: () => void }}
 */
export function createErrorMarker(Blockly, workspace, title) {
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
    block.setWarningText(`${title}\n${Blockly.utils.string.wrap(text, LINE_LENGTH)}`, WARNING_ID);
    marked.add(block.id);
    block.select();
    workspace.scrollBoundsIntoView?.(block.getBoundingRectangle());
    const icon = block.getIcon?.("warning");
    // setBubbleVisible returns a promise in recent Blockly; a failed bubble is not worth an error
    Promise.resolve(icon?.setBubbleVisible(true)).catch(() => {});
  };

  return { show, clear };
}
