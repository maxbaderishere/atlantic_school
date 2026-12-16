// @vitest-environment node
// What McConstructor does not offer of Blockly's functions: "if - return" and "allow statements".

import assert from "node:assert/strict";
import { test } from "vitest";

import { Blockly } from "./harness.ts";

test('the flyout of functions has no "if — return"', () => {
  assert.equal(Blockly.Blocks.procedures_ifreturn, undefined);
  const workspace = new Blockly.Workspace();
  try {
    const flyout = Blockly.Procedures.flyoutCategory(workspace as never) as { type?: string }[];
    assert.deepEqual(
      flyout.map((item) => item.type),
      ["procedures_defnoreturn", "procedures_defreturn"],
    );
  } finally {
    workspace.dispose();
  }
});

test('a function with a value has no "allow statements" checkbox', () => {
  const workspace = new Blockly.Workspace();
  try {
    const block = workspace.newBlock("procedures_defreturn");
    const container = (block as unknown as { decompose: (w: Blockly.Workspace) => Blockly.Block }).decompose(
      workspace,
    );
    assert.equal(container.getInput("STATEMENT_INPUT"), null);
    assert.ok(block.getInput("STACK"), "the body of the function stays");
  } finally {
    workspace.dispose();
  }
});
