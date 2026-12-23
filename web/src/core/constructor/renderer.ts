// School geometry for Zelos. The editor, toolbox and gallery use the same renderer.

import type * as BlocklyModule from "blockly";

/** The name the renderer is registered under; `renderer` option of `Blockly.inject`. */
export const RENDERER_NAME = "mc";

type Measurable = BlocklyModule.blockRendering.Measurable;

/**
 * Registers the "mc" renderer in Blockly. Calling it again does nothing.
 * @param Blockly The Blockly instance used by the workspace.
 */
export function registerRenderer(Blockly: typeof BlocklyModule): void {
  if (Blockly.registry.hasItem(Blockly.registry.Type.RENDERER, RENDERER_NAME)) {
    return;
  }
  const { Types } = Blockly.blockRendering;

  class Constants extends Blockly.zelos.ConstantProvider {
    constructor() {
      super();
      const unit = this.GRID_UNIT;
      // Equal corner and notch heights give each command the same inset above and below.
      this.CORNER_RADIUS = this.NOTCH_HEIGHT = 1.5 * unit;
      this.FIELD_BORDER_RECT_RADIUS = this.CORNER_RADIUS;
      this.NOTCH_WIDTH = 7 * unit;
      this.STATEMENT_BOTTOM_SPACER = -this.NOTCH_HEIGHT;
      this.STATEMENT_INPUT_PADDING_LEFT = 5 * unit;
      this.BOTTOM_ROW_AFTER_STATEMENT_MIN_HEIGHT = this.STATEMENT_INPUT_PADDING_LEFT;
      this.MIN_BLOCK_HEIGHT = this.DUMMY_INPUT_MIN_HEIGHT + 2 * this.CORNER_RADIUS;
    }

    override makeNotch() {
      const width = this.NOTCH_WIDTH;
      const height = this.NOTCH_HEIGHT;
      // Mirror the same smooth shoulders for both directions of the SVG outline.
      const profile = (direction: 1 | -1) => {
        const dx = direction * this.MEDIUM_PADDING;
        const flat = direction * width - 2 * dx;
        return (
          `c ${dx / 2},0 ${dx / 2},${height} ${dx},${height} h ${flat} ` +
          `c ${dx / 2},0 ${dx / 2},${-height} ${dx},${-height}`
        );
      };
      return { type: this.SHAPES.NOTCH, width, height, pathLeft: profile(1), pathRight: profile(-1) };
    }
  }

  /** Elements that stay at the end of a row, to the right of the icons. */
  const isRowEnd = (elem: Measurable): boolean =>
    Types.isJaggedEdge(elem) || Types.isStatementInput(elem) || Types.isExternalInput(elem);

  class RenderInfo extends Blockly.zelos.RenderInfo {
    override getInRowSpacing_(prev: Measurable | null, next: Measurable | null): number {
      const edge = prev ?? next;
      if (
        !this.outputConnection &&
        (!prev || !next) &&
        edge &&
        (Types.isField(edge) || Types.isIcon(edge) || Types.isInlineInput(edge))
      ) {
        return this.constants_.MEDIUM_LARGE_PADDING;
      }
      return super.getInRowSpacing_(prev, next);
    }

    protected override finalizeVerticalAlignment_(): void {
      // Keep measured padding even around tall expressions and single-label branches.
      // Zelos normally compresses those rows after measurement.
    }

    protected override createRows_(): void {
      super.createRows_();
      // Leave the thinner caps of inline values intact so they fit a standard row.
      if (!this.outputConnection) {
        for (const cap of [this.topRow, this.bottomRow]) {
          cap.minHeight = Math.max(cap.minHeight, this.constants_.CORNER_RADIUS);
        }
      }
      // A statement can carry its own caption ("else"). Give it a header so the
      // nested stack starts at the same indentation in every language.
      for (const branch of [...this.inputRows]) {
        if (!branch.hasStatement || !branch.elements.some((elem) => Types.isField(elem))) continue;
        const header = new Blockly.blockRendering.InputRow(this.constants_);
        header.elements = branch.elements.filter((elem) => !Types.isStatementInput(elem));
        branch.elements = branch.elements.filter((elem) => Types.isStatementInput(elem));
        header.minHeight = this.constants_.DUMMY_INPUT_MIN_HEIGHT;
        this.rows.splice(this.rows.indexOf(branch), 0, header);
        this.inputRows.splice(this.inputRows.indexOf(branch), 0, header);
      }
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
    protected override makeConstants_(): Constants {
      return new Constants();
    }

    protected override makeRenderInfo_(block: BlocklyModule.BlockSvg): RenderInfo {
      return new RenderInfo(this, block);
    }
  }

  Blockly.blockRendering.register(RENDERER_NAME, Renderer);
}
