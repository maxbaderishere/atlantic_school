// What block generators use to build Python, in one place: operator precedence, defaults for
// empty inputs, string escaping, variable names. Generators get these as their `g` argument
// and never touch Blockly's generator directly.
//
// Coordinates are not rounded here: `place`, `fill`, `get_block` and `teleport` of the `mc`
// module round them down themselves, so 7 / 2 works as a coordinate in both IDEs.

/**
 * @typedef {object} Helpers
 * @property {Record<string, number>} Order Python operator precedence, Blockly's `Order`.
 * @property {(block: any, name: string, order?: number, fallback?: string) => string} value
 *   Code of the block in a value input; `fallback` ("0" by default) when the input is empty.
 *   `order` is how tightly the code around it binds: Order.NONE inside a call's parentheses.
 * @property {(block: any, name: string) => string} text
 *   Code of a value input that should hold text; an empty input gives "".
 * @property {(block: any, name: string) => string} statements
 *   Indented code of a statement input; `pass` when it is empty.
 * @property {(block: any, name: string) => string} variable Python name of a variable field.
 * @property {(value: string) => string} quote A Python string literal.
 * @property {(seconds: string) => string} pause A statement that waits so long while the other
 *   scripts go on (atlantic_school._scripts.pause); for the "wait" block.
 * @property {(condition: string) => string} waitUntil A statement that waits, the other scripts
 *   going on, until the condition is true; it checks it every WAIT_UNTIL_CHECK seconds.
 * @property {(block: any, name: string) => string} loopBody Indented code of a loop's body
 *   statement input; for every loop block: the other scripts run at the start of each pass.
 * @property {(module: string) => void} addImport A module of the standard library the block's
 *   code uses: `addImport("math")` puts `import math` at the top.
 * @property {() => void} lists Imports the list functions of atlantic_school._lists that the list
 *   blocks' code calls (LIST_HELPERS).
 * @property {() => string | [string, number]} builtin Blockly's own generator of this block:
 *   for a built-in block that only changes some cases.
 */

/**
 * How often "wait until" checks its condition, in seconds: about one server tick. A bare `yield`
 * would spin the worker while the condition waits on a variable another script changes.
 */
export const WAIT_UNTIL_CHECK = 0.05;

/** Functions of atlantic_school._lists: students' variables never take these names. */
export const LIST_HELPERS = [
  "list_append",
  "list_insert",
  "list_item",
  "list_remove",
  "list_remove_value",
  "list_set",
];

/**
 * A Python string literal in double quotes, or in single quotes when the text has double ones
 * and no single ones. Replaces Blockly's `quote_`, which prefers single quotes.
 * @param {string} value
 * @returns {string}
 */
export function pythonQuote(value) {
  let text = value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n");
  let quote = '"';
  if (text.includes('"')) {
    if (text.includes("'")) {
      text = text.replace(/"/g, '\\"');
    } else {
      quote = "'";
    }
  }
  return `${quote}${text}${quote}`;
}

/**
 * Builds the helpers over Blockly's Python generator.
 * @param {any} generator Blockly's `pythonGenerator`.
 * @param {Record<string, number>} Order Blockly's Python `Order`.
 * @returns {Omit<Helpers, "builtin">}
 */
export function createHelpers(generator, Order) {
  return Object.freeze({
    Order,
    value: (block, name, order = Order.NONE, fallback = "0") =>
      generator.valueToCode(block, name, order) || fallback,
    text: (block, name) => generator.valueToCode(block, name, Order.NONE) || generator.quote_(""),
    statements: (block, name) => generator.statementToCode(block, name) || generator.PASS,
    variable: (block, name) => generator.getVariableName(block.getFieldValue(name)),
    quote: (value) => generator.quote_(value),
    pause: (seconds) => `yield from pause(${seconds})\n`,
    waitUntil: (condition) =>
      `while not ${condition}:\n${generator.INDENT}yield from pause(${WAIT_UNTIL_CHECK})\n`,
    loopBody: (block, name) =>
      generator.addLoopTrap(generator.statementToCode(block, name), block) || generator.PASS,
    addImport: (module) => {
      generator.definitions_[`import_${module}`] = `import ${module}`;
    },
    lists: () => {
      generator.definitions_.import_mc_lists = `from atlantic_school._lists import ${LIST_HELPERS.join(", ")}`;
    },
  });
}
