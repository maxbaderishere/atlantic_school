// What block generators use to build Python, in one place: operator precedence, defaults for
// empty inputs, string escaping, variable names. Generators get these as their `g` argument
// and never touch Blockly's generator directly.
//
// Coordinates are not rounded here: `place`, `fill`, `get_block` and `teleport` of the `mc`
// module round them down themselves, so 7 / 2 works as a coordinate in both IDEs.

import type * as BlocklyModule from "blockly";
import type { Order as PythonOrder, PythonGenerator } from "blockly/python";

export interface Helpers {
  /** Python operator precedence, Blockly's `Order`. */
  Order: typeof PythonOrder;
  /**
   * Code of the block in a value input; `fallback` ("0" by default) when the input is empty.
   * `order` is how tightly the code around it binds: Order.NONE inside a call's parentheses.
   */
  value: (block: BlocklyModule.Block, name: string, order?: number, fallback?: string) => string;
  /** Code of a value input that should hold text; an empty input gives "". */
  text: (block: BlocklyModule.Block, name: string) => string;
  /** Indented code of a statement input; `pass` when it is empty. */
  statements: (block: BlocklyModule.Block, name: string) => string;
  /** Python name of a variable field. */
  variable: (block: BlocklyModule.Block, name: string) => string;
  /** A Python string literal. */
  quote: (value: string) => string;
  /**
   * A statement that waits so long while the other
   * scripts go on (atlantic_school._scripts.pause); for the "wait" block.
   */
  pause: (seconds: string) => string;
  /**
   * A statement that waits, the other scripts
   * going on, until the condition is true; it checks it every WAIT_UNTIL_CHECK seconds.
   */
  waitUntil: (condition: string) => string;
  /**
   * Indented code of a loop's body statement input; for every loop block: the other scripts
   * run at the start of each pass.
   */
  loopBody: (block: BlocklyModule.Block, name: string) => string;
  /**
   * A module of the standard library the block's code uses: `addImport("math")` puts
   * `import math` at the top.
   */
  addImport: (module: string) => void;
  /**
   * Imports the list functions of atlantic_school._lists that the list blocks' code calls
   * (LIST_HELPERS).
   */
  lists: () => void;
  /**
   * Code where Python allows no `yield` (a list comprehension): each `(yield from f(...))` of a
   * function call becomes `call_now(f(...))`, which runs the function to its end at once; imports
   * `call_now` only when it is needed.
   */
  noYield: (code: string) => string;
  /**
   * Blockly's own generator of this block:
   * for a built-in block that only changes some cases.
   */
  builtin: () => string | [string, number];
}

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
] as const;

/**
 * A Python string literal in double quotes, or in single quotes when the text has double ones
 * and no single ones. Replaces Blockly's `quote_`, which prefers single quotes.
 */
export function pythonQuote(value: string): string {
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
 * @param generator Blockly's `pythonGenerator`.
 * @param Order Blockly's Python `Order`.
 */
export function createHelpers(
  generator: PythonGenerator,
  Order: typeof PythonOrder,
): Readonly<Omit<Helpers, "builtin">> {
  return Object.freeze({
    Order,
    value: (block, name, order = Order.NONE, fallback = "0") =>
      generator.valueToCode(block, name, order) || fallback,
    text: (block, name) => generator.valueToCode(block, name, Order.NONE) || generator.quote_(""),
    statements: (block, name) => generator.statementToCode(block, name) || generator.PASS,
    variable: (block, name) => generator.getVariableName(block.getFieldValue(name) as string),
    quote: (value) => generator.quote_(value),
    pause: (seconds) => `yield from pause(${seconds})\n`,
    waitUntil: (condition) =>
      `while not ${condition}:\n${generator.INDENT}yield from pause(${WAIT_UNTIL_CHECK})\n`,
    loopBody: (block, name) =>
      generator.addLoopTrap(generator.statementToCode(block, name), block) || generator.PASS,
    addImport: (module) => {
      // `definitions_` is protected in Blockly's typings.
      const internals = generator as unknown as { definitions_: Record<string, string> };
      internals.definitions_[`import_${module}`] = `import ${module}`;
    },
    noYield: (code) => {
      if (!code.includes("(yield from ")) return code;
      const internals = generator as unknown as { definitions_: Record<string, string> };
      internals.definitions_.import_mc_call_now = "from atlantic_school._scripts import call_now";
      return code.replaceAll("(yield from ", "call_now(");
    },
    lists: () => {
      const internals = generator as unknown as { definitions_: Record<string, string> };
      internals.definitions_.import_mc_lists = `from atlantic_school._lists import ${LIST_HELPERS.join(", ")}`;
    },
  });
}
