// @vitest-environment node
// Every example of every block generates exactly its expected Python, and that Python parses.
// An example's Python is the body of its script (harness.js scriptBodies): the blocks' own code
// with the steps where the other scripts may run, without the function around it.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { describe, test } from "vitest";

import { BLOCKS } from "../../../src/core/constructor/registry.ts";
import { exampleState, scriptBodies, toPython } from "./harness.ts";

for (const block of BLOCKS) {
  describe(block.type, () => {
    block.examples.forEach((example, index) => {
      test(`example ${index + 1}`, () => {
        assert.equal(scriptBodies(toPython(exampleState(example))), example.python);
      });
    });
  });
}

test("the expected Python of every example is valid Python", { timeout: 30_000 }, (ctx) => {
  const programs = BLOCKS.flatMap((block) => block.examples.map((example) => example.python));
  const check = spawnSync(
    "python",
    [
      "-I",
      "-c",
      "import ast, json, sys, textwrap\n" +
        "for code in json.loads(sys.stdin.buffer.read()):\n" +
        "    ast.parse('def script():\\n' + textwrap.indent(code, '    '))",
    ],
    { input: JSON.stringify(programs), encoding: "utf-8" },
  );
  if (check.error) {
    ctx.skip(`python is not on PATH: ${check.error.message}`);
  }
  assert.equal(check.status, 0, check.stderr);
});
