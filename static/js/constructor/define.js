// What a block module is made of. Each block of McConstructor lives in one module under blocks/
// and exports `defineBlock({...})`: its look, its Python, its texts, its docs and its examples.
// How to add one: docs/adding-a-block.md.
//
// Plain data, no Blockly import: block modules load the same in the browser and in Node tests.
// registry.js turns the descriptors into Blockly blocks and generators.

/**
 * @typedef {import("../shared/locale.js").Locale} Locale
 * @typedef {import("./generator-helpers.js").Helpers} Helpers
 */

/**
 * @typedef {object} BlockDocs
 * @property {string} description One or two sentences for the student; also the block's tooltip.
 * @property {Record<string, string>} [args] Input or field name -> what it means.
 */

/**
 * @typedef {object} BlockExample
 *   One generation test: the blocks, and the Python they must give.
 * @property {object[]} [blocks] Blocks in Blockly's JSON serialization, stacked under
 *   "when run" in this order.
 * @property {object} [workspace] A whole workspace instead, when the example needs its own layout.
 * @property {string} python The expected program.
 */

/**
 * @typedef {object} BlockDescriptor
 * @property {string} type Blockly type: "mc_..." for our blocks, Blockly's name for a built-in one.
 * @property {string} category Category id from categories.js.
 * @property {number} order Place in the category's toolbox, smaller first.
 * @property {boolean} [builtin] The block and its texts come with Blockly: no `definition`;
 *   `messages` may only replace Blockly's own texts; `generator`, when given, replaces Blockly's.
 * @property {boolean} [entry] A program starts at this block ("when run"): only blocks
 *   attached under an entry block become code.
 * @property {object | ((context: { locale: Locale }) => object)} [definition]
 *   Blockly JSON definition without `type`; `colour` and `tooltip` come from the category and
 *   the docs. Texts are "%{BKY_KEY}" references to `messages`.
 * @property {(block: any, g: Helpers) => string | [string, number]} [generator]
 *   Python of the block: a statement's code with its "\n", or [expression, order] for a value.
 * @property {string[]} [python] Names from the `mc` module the generator calls: variables of the
 *   student never take them.
 * @property {object | object[] | ((locale: Locale) => object | object[])} [toolbox]
 *   Extra fields of the toolbox entry (shadow inputs, extraState); an array gives several entries.
 * @property {Record<Locale, Record<string, string>>} [messages] Texts for "%{BKY_KEY}", per language
 *   (for a built-in block, Blockly's keys with our wording).
 * @property {Record<Locale, BlockDocs>} docs For the tooltip and the documentation panel.
 * @property {BlockExample[]} examples At least one; the tests generate each.
 */

/**
 * Declares a block; the argument is returned frozen, ready for blocks/index.js.
 * @param {BlockDescriptor} descriptor
 * @returns {Readonly<BlockDescriptor>}
 */
export function defineBlock(descriptor) {
  return Object.freeze(descriptor);
}

/**
 * A number the student can edit in place, for toolbox inputs and examples.
 * @param {number} value
 * @returns {object}
 */
export function shadowNumber(value) {
  return { shadow: { type: "math_number", fields: { NUM: value } } };
}

/**
 * A text the student can edit in place.
 * @param {string} value
 * @returns {object}
 */
export function shadowText(value) {
  return { shadow: { type: "text", fields: { TEXT: value } } };
}

/**
 * A block type picked from the list of materials (blocks/world/material.js).
 * @param {string} id Short id from shared/materials.js.
 * @returns {object}
 */
export function shadowMaterial(id) {
  return { shadow: { type: "mc_material", fields: { MATERIAL: id } } };
}

/**
 * A block plugged into an input, for examples: `{ X: plug({ type: "variables_get", ... }) }`.
 * @param {object} block Block in Blockly's JSON serialization.
 * @returns {object}
 */
export function plug(block) {
  return { block };
}
