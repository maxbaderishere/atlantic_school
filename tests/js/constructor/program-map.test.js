// Each line of the generated program knows its block: that is how an error on a line of main.py
// becomes an arrow on a block.

import assert from "node:assert/strict";
import { test } from "node:test";

import { plug, shadowNumber, shadowText } from "../../../static/js/constructor/define.js";
import { openWorkspace, underWhenRun } from "./harness.js";

/**
 * @param {object[]} blocks Stacked under "when run".
 * @returns {[string, string | null][]} Each line with the id of its block.
 */
function traced(blocks) {
  const { program, dispose } = openWorkspace(underWhenRun(blocks));
  dispose();
  return program.code.trimEnd().split("\n").map((line, i) => [line, program.blockIds[i]]);
}

const say = (id, text) => ({ type: "mc_message", id, inputs: { TEXT: shadowText(text) } });

test("statements, if / elif / else and their branches", () => {
  assert.deepEqual(traced([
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
  ]), [
    ['message("a")', "first"],
    ["if True:", "if"],
    ['    message("b")', "then"],
    ["elif False:", "if"],
    ["    pass", "if"],
    ["else:", "if"],
    ['    message("c")', "else"],
    ['message("d")', "last"],
  ]);
});

test("a loop body, and the line after the loop is not the loop's", () => {
  assert.deepEqual(traced([
    {
      type: "controls_repeat_ext",
      id: "loop",
      inputs: {
        TIMES: shadowNumber(2),
        DO: plug({ ...say("inside", "a"), next: { block: say("inside2", "b") } }),
      },
    },
    say("after", "c"),
  ]), [
    ["for count in range(2):", "loop"],
    ['    message("a")', "inside"],
    ['    message("b")', "inside2"],
    ['message("c")', "after"],
  ]);
});

test("imports belong to no block", () => {
  const lines = traced([{
    type: "mc_message",
    id: "dice",
    inputs: { TEXT: plug({ type: "math_random_int", inputs: { FROM: shadowNumber(1), TO: shadowNumber(6) } }) },
  }]);

  assert.deepEqual(lines, [
    ["import random", null],
    ["", null],
    ["", null],
    ["message(random.randint(1, 6))", "dice"],
  ]);
});

test("an empty program has no lines", () => {
  const { program, dispose } = openWorkspace(underWhenRun([]));
  dispose();
  assert.deepEqual(program, { code: "", blockIds: [] });
});
