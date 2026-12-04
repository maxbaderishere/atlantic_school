// From the workspace to the Python program the worker runs and the student reads.
//
// Only blocks stacked under an entry block ("when run") become code; blocks lying apart are
// left out (the page also greys them out). The Python is meant for children to read, so the
// generator is tuned once (configureGenerator):
//   - 4-space indents and double-quoted strings, as in the Python IDE;
//   - variable names keep their letters: Blockly would turn "счёт" into "_D1_81_D1_87...";
//   - no "x = None" line per variable at the top.

import { pythonQuote } from "./generator-helpers.js";

/** Blockly's generator keeps the variable declarations under this key of `definitions_`. */
const VARIABLE_DEFINITIONS = "variables";

const INDENT = "    ";

/**
 * Tunes Blockly's Python generator for McConstructor; call once, before generating.
 * @param {any} Blockly
 * @param {any} generator Blockly's `pythonGenerator`.
 * @param {string[]} reservedNames Names of the `mc` module: variables never take them.
 */
export function configureGenerator(Blockly, generator, reservedNames) {
  generator.INDENT = INDENT;
  generator.quote_ = pythonQuote;
  if (reservedNames.length > 0) {
    generator.addReservedWords(reservedNames.join(","));
  }
  // init() resets an existing name database instead of creating Blockly's own
  generator.nameDB_ = new (unicodeNames(Blockly))(generator.RESERVED_WORDS_);
}

/**
 * Generates the program: the code under each entry block, top to bottom.
 * @param {any} workspace
 * @param {any} generator The configured `pythonGenerator`.
 * @param {ReadonlySet<string>} entryTypes Types of the blocks a program starts at.
 * @returns {string} Python source, "" when nothing is under an entry block.
 */
export function generateProgram(workspace, generator, entryTypes) {
  generator.init(workspace);
  const scripts = [];
  for (const block of workspace.getTopBlocks(true)) {
    if (entryTypes.has(block.type) && block.isEnabled()) {
      const code = generator.blockToCode(block);
      if (typeof code === "string" && code.trim()) {
        scripts.push(code);
      }
    }
  }
  delete generator.definitions_[VARIABLE_DEFINITIONS];
  return tidy(generator.finish(scripts.join("\n")));
}

/**
 * Removes the blank lines and trailing spaces Blockly leaves around the code.
 * @param {string} code
 * @returns {string} Code ending with one "\n", or "".
 */
function tidy(code) {
  const lines = code.split("\n").map((line) => line.trimEnd());
  const text = lines.join("\n").replace(/\n{3,}/g, "\n\n\n").trim();
  return text ? `${text}\n` : "";
}

/**
 * Blockly's name database with Unicode identifiers: Python 3 takes "счёт" and "pontuação",
 * Blockly's own `safeName` keeps only ASCII letters.
 * @param {any} Blockly
 * @returns {any} A subclass of `Blockly.Names`.
 */
function unicodeNames(Blockly) {
  return class UnicodeNames extends Blockly.Names {
    /**
     * @param {string} name A name the student typed.
     * @returns {string} A valid Python identifier.
     */
    safeName(name) {
      if (!name) {
        return "unnamed";
      }
      const safe = name.trim().replace(/[^\p{L}\p{Nd}_]/gu, "_");
      return /^\p{Nd}/u.test(safe) ? `my_${safe}` : safe;
    }
  };
}
