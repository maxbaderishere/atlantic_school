// All blocks of McConstructor, from blocks/index.js, and their installation into Blockly.
// Nothing here knows a block by its type: definitions, generators, texts and the toolbox all
// come from the block modules.

import { CATEGORIES } from "./categories.js";
import { createHelpers } from "./generator-helpers.js";
import { configureGenerator, generateProgram } from "./program.js";
import * as modules from "./blocks/index.js";

/** @typedef {import("./define.js").BlockDescriptor} BlockDescriptor */
/** @typedef {import("../shared/locale.js").Locale} Locale */

const categoryOrder = new Map(CATEGORIES.map((category) => [category.id, category.order]));

/** @type {readonly BlockDescriptor[]} Every block, by category, then by order. */
export const BLOCKS = Object.freeze(
  Object.values(modules)
    .flat()
    .sort((a, b) => (categoryOrder.get(a.category) ?? 0) - (categoryOrder.get(b.category) ?? 0)
      || a.order - b.order),
);

/** @type {ReadonlyMap<string, BlockDescriptor>} */
export const BLOCK_BY_TYPE = new Map(BLOCKS.map((block) => [block.type, block]));

/** @type {ReadonlySet<string>} Types of the blocks a program starts at. */
export const ENTRY_TYPES = new Set(BLOCKS.filter((block) => block.entry).map((block) => block.type));

/**
 * @typedef {object} BlocklyKit What Blockly gives, in the browser or in Node.
 * @property {any} Blockly
 * @property {any} generator Blockly's `pythonGenerator`.
 * @property {Record<string, number>} Order Blockly's Python `Order`.
 */

/**
 * Defines every block in Blockly, in one language, and tunes the Python generator.
 * Blockly's own texts for the language must already be loaded. Call once per page.
 * @param {BlocklyKit} kit
 * @param {Locale} locale
 */
export function installBlocks({ Blockly, generator, Order }, locale) {
  const helpers = createHelpers(generator, Order);
  const colours = new Map(CATEGORIES.map((category) => [category.id, category.colour]));

  for (const block of BLOCKS) {
    Object.assign(Blockly.Msg, block.messages?.[locale]);
    if (block.definition) {
      const definition = typeof block.definition === "function"
        ? block.definition({ locale })
        : block.definition;
      Blockly.common.defineBlocksWithJsonArray([{
        colour: colours.get(block.category),
        tooltip: block.docs[locale]?.description,
        ...structuredClone(definition),
        type: block.type,
      }]);
    }
    if (block.generator) {
      const builtin = generator.forBlock[block.type];
      generator.forBlock[block.type] = (b) => block.generator(b, {
        ...helpers,
        builtin: () => builtin.call(generator, b, generator),
      });
    }
  }
  configureGenerator(Blockly, generator, BLOCKS.flatMap((block) => block.python ?? []));
}

/**
 * The program of the workspace, with the block of each line.
 * @param {any} workspace
 * @param {any} generator The `pythonGenerator` installBlocks has tuned.
 * @returns {import("./program.js").Program}
 */
export function workspaceToProgram(workspace, generator) {
  return generateProgram(workspace, generator, ENTRY_TYPES);
}

/**
 * The program of the workspace, as Python.
 * @param {any} workspace
 * @param {any} generator The `pythonGenerator` installBlocks has tuned.
 * @returns {string}
 */
export function workspaceToPython(workspace, generator) {
  return workspaceToProgram(workspace, generator).code;
}
