// @vitest-environment node
// The helpers of the run*.test.ts scenarios build the JSON Blockly loads.

import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { shadowNumber } from "../../../src/core/constructor/define.ts";
import { openWorkspace } from "./harness.ts";
import {
  callFunction,
  callValue,
  chooseTurtle,
  defineFunction,
  defineValueFunction,
  say,
  turtleDo,
  variable,
  whenRun,
  workspaceOf,
} from "./run-harness.ts";

describe("run helpers", () => {
  test("the function helpers give blocks Blockly loads without warnings", () => {
    const { workspace, dispose } = openWorkspace(
      workspaceOf(
        defineFunction("башня", ["высота"], [say(variable("высота"))]),
        defineValueFunction("удвоить", ["n"], [], variable("n")),
        whenRun([
          callFunction("башня", { высота: shadowNumber(1) }),
          say(callValue("удвоить", { n: shadowNumber(2) })),
        ]),
      ),
    );
    try {
      for (const type of [
        "procedures_defnoreturn",
        "procedures_defreturn",
        "procedures_callnoreturn",
        "procedures_callreturn",
      ]) {
        assert.equal(workspace.getBlocksByType(type, false).length, 1, type);
      }
    } finally {
      dispose();
    }
  });

  test("the turtle helpers give the JSON of the turtle blocks", () => {
    const block = chooseTurtle(
      variable("первая"),
      [turtleDo("forward", { STEPS: shadowNumber(1) }), turtleDo("turn_left")],
      "s",
    );

    assert.deepEqual(JSON.parse(JSON.stringify(block)), {
      type: "mc_turtle_select",
      id: "s",
      inputs: {
        TURTLE: { block: { type: "variables_get", fields: { VAR: { name: "первая" } } } },
        DO: {
          block: {
            type: "mc_turtle_forward",
            inputs: { STEPS: shadowNumber(1) },
            next: { block: { type: "mc_turtle_turn_left" } },
          },
        },
      },
    });
  });
});
