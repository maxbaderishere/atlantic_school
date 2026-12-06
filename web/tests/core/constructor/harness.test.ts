// @vitest-environment node
// The harness fails a test when Blockly warns while loading blocks.

import assert from "node:assert/strict";
import { test } from "vitest";

import { openWorkspace, toPython, underWhenRun } from "./harness.ts";

// A literal on purpose: the shadow helpers would throw their own error first.
const diamondPlace = () =>
  underWhenRun([
    {
      type: "mc_place",
      inputs: { BLOCK: { shadow: { type: "mc_material", fields: { MATERIAL: "diamond" } } } },
    },
  ]);

const WARNED =
  /^Error: Blockly warned while loading blocks: Cannot set the dropdown's value to an unavailable option\. Block type: mc_material, Field name: MATERIAL, Value: diamond/;

test("a dropdown value Blockly does not have fails the test", () => {
  assert.throws(() => toPython(diamondPlace()), WARNED);
});

test("openWorkspace fails the same way", () => {
  assert.throws(() => openWorkspace(diamondPlace()), WARNED);
});

test("console.warn is given back after a load", () => {
  const before = console.warn;
  toPython(underWhenRun([]));
  assert.throws(() => toPython(diamondPlace()), WARNED);
  assert.equal(console.warn, before);
});
