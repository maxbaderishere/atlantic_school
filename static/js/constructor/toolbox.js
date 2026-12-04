// The toolbox, built from data: categories.js gives the categories and their order, the block
// descriptors give their category, their order and their toolbox entries.

import { CATEGORIES } from "./categories.js";

/** @typedef {import("./define.js").BlockDescriptor} BlockDescriptor */
/** @typedef {import("../shared/locale.js").Locale} Locale */

/**
 * Builds Blockly's JSON toolbox.
 * @param {readonly BlockDescriptor[]} blocks Sorted by category and order (registry.BLOCKS).
 * @param {Locale} locale
 * @returns {object} A "categoryToolbox".
 */
export function buildToolbox(blocks, locale) {
  const categories = [...CATEGORIES].sort((a, b) => a.order - b.order);
  return {
    kind: "categoryToolbox",
    contents: categories.map((category) => {
      const entry = { kind: "category", name: category.name[locale], colour: category.colour };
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
 * @param {BlockDescriptor} block
 * @param {Locale} locale
 * @returns {object[]} One toolbox entry per item of the block's `toolbox`.
 */
function toolboxEntries(block, locale) {
  const extra = typeof block.toolbox === "function" ? block.toolbox(locale) : block.toolbox;
  const items = Array.isArray(extra) ? extra : [extra ?? {}];
  return items.map((item) => ({ kind: "block", type: block.type, ...structuredClone(item) }));
}
