import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { defineBlock, type BlockDescriptor } from "../../../src/core/constructor/define.ts";

function valid(): BlockDescriptor {
  return {
    type: "mc_test",
    category: "world",
    order: 1,
    definition: {},
    generator: () => "",
    docs: { ru: { description: "x" }, "pt-br": { description: "x" } },
    examples: [{ blocks: [], python: "" }],
  };
}

describe("defineBlock", () => {
  test("a valid block is returned frozen", () => {
    assert.ok(Object.isFrozen(defineBlock(valid())));
  });

  const cases: [string, Partial<BlockDescriptor>, string][] = [
    ["no type", { type: "" }, "defineBlock: a block needs a type"],
    [
      "unknown category",
      { category: "nowhere" },
      'defineBlock("mc_test"): unknown category "nowhere"; the categories are in categories.ts',
    ],
    [
      "empty description",
      { docs: { ru: { description: "x" }, "pt-br": { description: " " } } },
      'defineBlock("mc_test"): no docs.pt-br.description',
    ],
    ["no examples", { examples: [] }, 'defineBlock("mc_test"): no examples; a block needs at least one'],
    [
      "example without blocks",
      { examples: [{ python: "" }] },
      'defineBlock("mc_test"): example 1 has neither blocks nor workspace',
    ],
    [
      "no definition",
      { definition: undefined },
      'defineBlock("mc_test"): a block of ours needs a definition',
    ],
    ["no generator", { generator: undefined }, 'defineBlock("mc_test"): a block of ours needs a generator'],
    [
      "afterInit on a block of ours",
      { afterInit: () => undefined },
      'defineBlock("mc_test"): afterInit is only for a built-in block; a block of ours has its own definition',
    ],
  ];
  for (const [title, patch, message] of cases) {
    test(`throws: ${title}`, () => {
      const d = { ...valid(), ...patch };
      assert.throws(() => defineBlock(d), { message });
    });
  }
});
