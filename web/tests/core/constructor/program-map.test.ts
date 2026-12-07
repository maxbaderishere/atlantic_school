// @vitest-environment node
// Each line of the generated program knows its block: that is how an error on a line of main.py
// becomes an arrow on a block. The steps (`yield`) belong to the block before them or to the loop.

import assert from "node:assert/strict";
import { test } from "vitest";

import { plug, shadowNumber, shadowText } from "../../../src/core/constructor/define.ts";
import { openWorkspace, underWhenRun } from "./harness.ts";
import type { BlocklyJson } from "../../../src/core/constructor/define.ts";

/**
 * @param {object} state Workspace state.
 * @returns {[string, string | null][]} Each line with the id of its block.
 */
function tracedState(state: BlocklyJson): [string, string | null][] {
  const { program, dispose } = openWorkspace(state);
  dispose();
  return program.code
    .trimEnd()
    .split("\n")
    .map((line, i) => [line, program.blockIds[i]!]);
}

/**
 * @param {object[]} blocks Stacked under "when run".
 * @returns {[string, string | null][]} The lines of the script's body, each with its block.
 */
function traced(blocks: BlocklyJson[]): [string, string | null][] {
  const lines = tracedState(underWhenRun(blocks));
  const start = lines.findIndex(([line]) => line.startsWith("def "));
  const end = lines.findIndex(([line], i) => i > start && !line.startsWith("    "));
  return lines.slice(start + 1, end).map(([line, id]) => [line.slice(4), id!]);
}

const say = (id: string, text: string): BlocklyJson => ({
  type: "mc_message",
  id,
  inputs: { TEXT: shadowText(text) },
});

test("statements, if / elif / else and their branches", () => {
  assert.deepEqual(
    traced([
      say("first", "a"),
      {
        type: "controls_if",
        id: "if",
        extraState: { elseIfCount: 1, hasElse: true },
        inputs: {
          IF0: plug({ type: "logic_boolean", fields: { BOOL: "TRUE" } }),
          DO0: plug(say("then", "b")),
          IF1: plug({ type: "logic_boolean", fields: { BOOL: "FALSE" } }),
          ELSE: plug(say("else", "c")),
        },
      },
      say("last", "d"),
    ]),
    [
      ['message("a")', "first"],
      ["yield", "first"],
      ["if True:", "if"],
      ['    message("b")', "then"],
      ["    yield", "then"],
      ["elif False:", "if"],
      ["    pass", "if"],
      ["else:", "if"],
      ['    message("c")', "else"],
      ["    yield", "else"],
      ['message("d")', "last"],
      ["yield", "last"],
    ],
  );
});

test("a loop body, and the line after the loop is not the loop's", () => {
  assert.deepEqual(
    traced([
      {
        type: "controls_repeat_ext",
        id: "loop",
        inputs: {
          TIMES: shadowNumber(2),
          DO: plug({ ...say("inside", "a"), next: { block: say("inside2", "b") } }),
        },
      },
      say("after", "c"),
    ]),
    [
      ["for count in range(2):", "loop"],
      ["    yield", "loop"],
      ['    message("a")', "inside"],
      ["    yield", "inside"],
      ['    message("b")', "inside2"],
      ["    yield", "inside2"],
      ['message("c")', "after"],
      ["yield", "after"],
    ],
  );
});

test("a repeat until loop maps its lines like Blockly's loops", () => {
  assert.deepEqual(
    traced([
      {
        type: "mc_repeat_until",
        id: "loop",
        inputs: {
          BOOL: plug({ type: "logic_boolean", fields: { BOOL: "TRUE" } }),
          DO: plug(say("inside", "a")),
        },
      },
      say("after", "c"),
    ]),
    [
      ["while not True:", "loop"],
      ["    yield", "loop"],
      ['    message("a")', "inside"],
      ["    yield", "inside"],
      ['message("c")', "after"],
      ["yield", "after"],
    ],
  );
});

test("imports, the function lines and the start of the scripts belong to no block", () => {
  const lines = tracedState(
    underWhenRun([
      {
        type: "mc_message",
        id: "dice",
        inputs: {
          TEXT: plug({ type: "math_random_int", inputs: { FROM: shadowNumber(1), TO: shadowNumber(6) } }),
        },
      },
    ]),
  );

  assert.deepEqual(lines, [
    ["import random", null],
    ["from atlantic_school import *", null],
    ["from atlantic_school._scripts import pause, run_scripts, walk_to", null],
    ["", null],
    ["", null],
    ["def script():", null],
    ["    message(random.randint(1, 6))", "dice"],
    ["    yield", "dice"],
    ["", null],
    ["run_scripts([script])", null],
  ]);
});

test("each script is a function of its own, and all run together", () => {
  const hat = (id: string, y: number, block: BlocklyJson): BlocklyJson => ({
    type: "mc_when_run",
    id,
    x: 0,
    y,
    next: { block },
  });
  const lines = tracedState({
    blocks: {
      languageVersion: 0,
      blocks: [hat("one", 0, say("first", "a")), hat("two", 200, say("second", "b"))],
    },
  });

  assert.deepEqual(lines.slice(4), [
    ["def script():", null],
    ['    message("a")', "first"],
    ["    yield", "first"],
    ["", null],
    ["def script2():", null],
    ['    message("b")', "second"],
    ["    yield", "second"],
    ["", null],
    ["run_scripts([script, script2])", null],
  ]);
});

test("an empty program has no lines", () => {
  const { program, dispose } = openWorkspace(underWhenRun([]));
  dispose();
  assert.deepEqual(program, { code: "", blockIds: [] });
});
