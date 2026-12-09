// Shows the error of a run on the block it came from, by itself: a warning icon with its bubble
// open (a title and the explanation, its tail pointing at the block), the block selected and
// scrolled into view. McConstructor has no console: this is where the student reads the error.
// When the error is about an argument and a block of the student's is plugged into that input
// (a variable, a sum), the bubble points at that block instead.

import type * as BlocklyModule from "blockly";

/** Id of our warning among the block's warnings: Blockly keeps one text per id. */
const WARNING_ID = "mc-error";

/**
 * About how many characters a line of the bubble has: Blockly does not wrap its text, and its
 * `wrap` balances the lines around this number, so a line can be somewhat longer.
 */
const LINE_LENGTH = 48;

export interface ErrorMarker {
  show(blockId: string, input: string | null, text: string): void;
  clear(): void;
}

/**
 * @param Blockly The Blockly module.
 * @param workspace A rendered Blockly workspace.
 * @param title First line of the bubble, such as "Ошибка".
 */
export function createErrorMarker(
  Blockly: typeof BlocklyModule,
  workspace: BlocklyModule.WorkspaceSvg,
  title: string,
): ErrorMarker {
  let marked = new Set<string>();

  const clear = (): void => {
    for (const id of marked) {
      workspace.getBlockById(id)?.setWarningText(null, WARNING_ID);
    }
    marked = new Set();
  };

  const show = (blockId: string, input: string | null, text: string): void => {
    clear();
    let block = workspace.getBlockById(blockId);
    if (!block) {
      return; // deleted while the program ran
    }
    const plugged = input && block.getInput(input) ? block.getInputTargetBlock(input) : null;
    if (plugged && !plugged.isShadow()) {
      block = plugged as BlocklyModule.BlockSvg;
    }
    block.setWarningText(`${title}\n${Blockly.utils.string.wrap(text, LINE_LENGTH)}`, WARNING_ID);
    marked.add(block.id);
    block.select();
    workspace.scrollBoundsIntoView(block.getBoundingRectangle());
    const icon = block.getIcon(Blockly.icons.IconType.WARNING);
    // setBubbleVisible returns a promise in recent Blockly; a failed bubble is not worth an error
    Promise.resolve(icon?.setBubbleVisible(true)).catch(() => {});
  };

  return { show, clear };
}
