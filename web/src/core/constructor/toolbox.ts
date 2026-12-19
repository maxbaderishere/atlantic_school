// The toolbox, built from data: categories.js gives the categories and their order, the block
// descriptors give their category, their order and their toolbox entries.

import { CATEGORIES } from "./categories.ts";
import type { BlockDescriptor, BlocklyJson } from "./define.ts";
import type { Locale } from "../shared/locale.ts";

/** A category of the toolbox: a list of blocks, or a flyout Blockly fills itself. */
export interface ToolboxCategory {
  kind: "category";
  id: string;
  name: string;
  colour: string;
  custom?: string;
  contents?: ToolboxBlock[];
}

/** One block of the toolbox. */
export interface ToolboxBlock {
  kind: "block";
  type: string;
  [field: string]: unknown;
}

/** Blockly's JSON toolbox. */
export interface Toolbox {
  kind: "categoryToolbox";
  contents: ToolboxCategory[];
}

/**
 * Builds Blockly's JSON toolbox.
 * @param blocks Sorted by category and order (registry.BLOCKS).
 * @param locale
 * @returns A "categoryToolbox".
 */
export function buildToolbox(blocks: readonly Readonly<BlockDescriptor>[], locale: Locale): Toolbox {
  const categories = [...CATEGORIES].sort((a, b) => a.order - b.order);
  return {
    kind: "categoryToolbox",
    contents: categories.map((category): ToolboxCategory => {
      const entry = {
        kind: "category" as const,
        id: category.id,
        name: category.name[locale],
        colour: category.colour,
      };
      if (category.custom) {
        // Blockly fills the flyout itself; the category's blocks are not listed
        return { ...entry, custom: category.custom };
      }
      const contents = blocks
        .filter((block) => block.category === category.id)
        .flatMap((block) => toolboxEntries(block, locale));
      return { ...entry, contents };
    }),
  };
}

/**
 * @param block
 * @param locale
 * @returns One toolbox entry per item of the block's `toolbox`.
 */
function toolboxEntries(block: Readonly<BlockDescriptor>, locale: Locale): ToolboxBlock[] {
  const extra = typeof block.toolbox === "function" ? block.toolbox(locale) : block.toolbox;
  const items: BlocklyJson[] = Array.isArray(extra) ? extra : [extra ?? {}];
  return items.map((item) => ({ kind: "block", type: block.type, ...structuredClone(item) }));
}
