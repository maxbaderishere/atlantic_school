// The "mc" block renderer: Blockly's zelos with the block's icons (the mutator's gear, a comment,
// a warning) at the END of the first row. Blockly puts them first, so "if" with its gear is
// pushed to the right of "else if" and "else"; here the three start at the same edge.

import type * as BlocklyModule from "blockly";

/** The name the renderer is registered under; `renderer` option of `Blockly.inject`. */
export const RENDERER_NAME = "mc";

type Measurable = BlocklyModule.blockRendering.Measurable;

/**
 * Registers the "mc" renderer in Blockly. Calling it again does nothing.
 * @param Blockly Blockly of the page (from the CDN): not imported here.
 */
export function registerRenderer(Blockly: typeof BlocklyModule): void {
  if (Blockly.registry.hasItem(Blockly.registry.Type.RENDERER, RENDERER_NAME)) {
    return;
  }
  const { Types } = Blockly.blockRendering;

  /** Elements that stay at the end of a row, to the right of the icons. */
  const isRowEnd = (elem: Measurable): boolean =>
    Types.isJaggedEdge(elem) || Types.isStatementInput(elem) || Types.isExternalInput(elem);

  class RenderInfo extends Blockly.zelos.RenderInfo {
    protected override createRows_(): void {
      super.createRows_();
      // Icons are only ever in the first input row, before everything else
      const row = this.inputRows.find((r) => r.elements.some((elem) => Types.isIcon(elem)));
      if (!row) {
        return;
      }
      const icons = row.elements.filter((elem) => Types.isIcon(elem));
      const rest = row.elements.filter((elem) => !Types.isIcon(elem));
      let end = rest.length;
      while (end > 0 && isRowEnd(rest[end - 1]!)) {
        end--;
      }
      row.elements = [...rest.slice(0, end), ...icons, ...rest.slice(end)];
    }
  }

  class Renderer extends Blockly.zelos.Renderer {
    protected override makeRenderInfo_(block: BlocklyModule.BlockSvg): RenderInfo {
      return new RenderInfo(this, block);
    }
  }

  Blockly.blockRendering.register(RENDERER_NAME, Renderer);
}
