// From the workspace to the Python program the worker runs. The student never sees it: McConstructor
// shows blocks only; the tests and the error arrow read it.
//
// Only blocks stacked under an entry block ("when run") become code; blocks lying apart are
// left out (the page also greys them out). The scripts run side by side, as in Scratch:
//
//     from atlantic_school import *
//     from atlantic_school._scripts import pause, run_scripts, walk_to
//
//     def script():
//         global счёт
//         place(0, 64, 0, "stone")
//         yield                      # after each block that calls `mc` (registry.js)
//         while True:
//             yield                  # at the start of each pass of a loop (INFINITE_LOOP_TRAP)
//             yield from pause(0.5)  # the "wait" block: the other scripts go on meanwhile
//
//     def script2():
//         message("hi")
//         yield
//
//     run_scripts([script, script2])
//
// The list blocks also import atlantic_school._lists (g.lists()), only in programs that use them.
// Each script is a generator function; atlantic_school._scripts steps them in turn, one yield at a time.
// Variables are global, shared by all scripts like Scratch's variables "for all sprites".
// The generator is tuned once (configureGenerator):
//   - 4-space indents and double-quoted strings, as in the Python IDE;
//   - variable names keep their letters: Blockly would turn "счёт" into "_D1_81_D1_87...";
//   - no "x = None" line per variable at the top.

import { LIST_HELPERS, pythonQuote } from "./generator-helpers.js";

/** Blockly's generator keeps the variable declarations under this key of `definitions_`. */
const VARIABLE_DEFINITIONS = "variables";

const INDENT = "    ";

/** Names the program uses besides `mc`'s functions: students' variables never take them. */
const RUNTIME_NAMES = ["pause", "run_scripts", "walk_to", "mc", "atlantic_school", ...LIST_HELPERS];
/** The worker's prelude imports only `mc`: block generators call its names bare, so import them. */
const RUNTIME_IMPORT = "from atlantic_school import *\nfrom atlantic_school._scripts import pause, run_scripts, walk_to";
const SCRIPT_NAME = "script";
/** Blockly's Names.NameType.PROCEDURE: script names do not clash with variables. */
const PROCEDURE = "PROCEDURE";

/** A step of a script: the scheduler may run the other scripts here. */
export const STEP = "yield\n";

/**
 * Tunes Blockly's Python generator for McConstructor; call once, before generating.
 * @param {any} Blockly
 * @param {any} generator Blockly's `pythonGenerator`.
 * @param {string[]} reservedNames Names of the `mc` module: variables never take them.
 */
export function configureGenerator(Blockly, generator, reservedNames) {
  generator.INDENT = INDENT;
  generator.quote_ = pythonQuote;
  generator.INFINITE_LOOP_TRAP = STEP; // every pass of every loop lets the other scripts run
  generator.addReservedWords([...reservedNames, ...RUNTIME_NAMES].join(","));
  // init() resets an existing name database instead of creating Blockly's own
  generator.nameDB_ = new (unicodeNames(Blockly))(generator.RESERVED_WORDS_);
}

/**
 * A generated program and where each of its lines came from.
 * @typedef {object} Program
 * @property {string} code Python source, "" when nothing is under an entry block.
 * @property {(string | null)[]} blockIds Id of the block each line belongs to: blockIds[n - 1]
 *   for line n, null for lines of no block (imports, blank lines).
 */

/**
 * Generates the program: a script function for each entry block, top to bottom, run side by side.
 *
 * Each statement is generated with a marker line before it (Blockly's STATEMENT_PREFIX), so the
 * lines can be traced back to their blocks; the markers are then cut out, and the code is the
 * same the student reads in the Python panel.
 * @param {any} workspace
 * @param {any} generator The configured `pythonGenerator`.
 * @param {ReadonlySet<string>} entryTypes Types of the blocks a program starts at.
 * @returns {Program}
 */
export function generateProgram(workspace, generator, entryTypes) {
  const prefix = generator.STATEMENT_PREFIX;
  generator.STATEMENT_PREFIX = MARKER_TEMPLATE;
  try {
    generator.init(workspace);
    const globals = workspace.getVariableMap().getAllVariables()
      .map((variable) => generator.getVariableName(variable.getId()));
    const names = [];
    const scripts = [];
    for (const block of workspace.getTopBlocks(true)) {
      if (entryTypes.has(block.type) && block.isEnabled()) {
        const body = generator.blockToCode(block);
        if (typeof body === "string" && body.split("\n").some((line) => line.trim() && !MARKER.test(line))) {
          const name = generator.nameDB_.getDistinctName(SCRIPT_NAME, PROCEDURE);
          names.push(name);
          scripts.push(scriptFunction(name, body, globals));
        }
      }
    }
    delete generator.definitions_[VARIABLE_DEFINITIONS];
    if (scripts.length === 0) {
      return traceLines(generator.finish(""));
    }
    generator.definitions_.import_mc_scripts = RUNTIME_IMPORT;
    const code = `${scripts.join("\n")}\nrun_scripts([${names.join(", ")}])\n`;
    return traceLines(generator.finish(code));
  } finally {
    generator.STATEMENT_PREFIX = prefix;
  }
}

/**
 * A script as a generator function. A body with no step yet gets one at the end: a function
 * without `yield` is not a generator.
 * @param {string} name
 * @param {string} body Code of the blocks under the entry block, with markers.
 * @param {string[]} globals Python names of the workspace's variables.
 * @returns {string}
 */
function scriptFunction(name, body, globals) {
  const lines = [`def ${name}():\n`];
  if (globals.length > 0) {
    lines.push(`${INDENT}global ${globals.join(", ")}\n`);
  }
  lines.push(body.replace(/^(?=.)/gm, INDENT));
  if (!/^\s*yield\b/m.test(body)) {
    lines.push(`${INDENT}${STEP}`);
  }
  return lines.join("");
}

/** Blockly puts this before each statement, with %1 replaced by the block id in single quotes. */
const MARKER_TEMPLATE = "#@block %1\n";
const MARKER = /^(\s*)#@block '(.*)'$/;

/**
 * Cuts the markers out and gives each line its block.
 *
 * A marker belongs to the next code line when that line has the marker's indent: Blockly also
 * leaves a marker at the end of each loop body, which the dedented next line must not take.
 * A line without a marker (else:, elif ...:, the rest of a multi-line statement) belongs to the
 * nearest marked line above it that is indented no deeper.
 * Blank lines and trailing spaces are tidied as they go: no blank lines at the ends, at most two
 * in a row.
 * @param {string} raw Generated code with markers.
 * @returns {Program}
 */
function traceLines(raw) {
  /** @type {{ text: string, id: string | null }[]} */
  const lines = [];
  /** @type {{ indent: number, id: string } | null} */
  let pending = null;
  /** @type {{ indent: number, id: string }[]} Marked lines that may still own the next ones. */
  const owners = [];
  let blankRun = 0;

  for (const rawLine of raw.split("\n")) {
    const text = rawLine.trimEnd();
    const marker = MARKER.exec(text);
    if (marker) {
      pending = { indent: marker[1].length, id: marker[2] };
      continue;
    }
    if (!text) {
      blankRun += 1;
      if (lines.length > 0 && blankRun <= 2) {
        lines.push({ text, id: null });
      }
      continue;
    }
    blankRun = 0;
    const indent = text.length - text.trimStart().length;
    const marked = pending?.indent === indent ? pending.id : null;
    pending = null;
    if (marked) {
      while (owners.length > 0 && owners.at(-1).indent >= indent) {
        owners.pop();
      }
      owners.push({ indent, id: marked });
      lines.push({ text, id: marked });
    } else {
      while (owners.length > 0 && owners.at(-1).indent > indent) {
        owners.pop();
      }
      lines.push({ text, id: owners.at(-1)?.id ?? null });
    }
  }
  while (lines.length > 0 && !lines.at(-1).text) {
    lines.pop();
  }
  return {
    code: lines.length > 0 ? `${lines.map((line) => line.text).join("\n")}\n` : "",
    blockIds: lines.map((line) => line.id),
  };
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
