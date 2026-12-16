// @vitest-environment node
// What McConstructor does not offer of Blockly's functions: "if - return" and "allow statements".

import assert from "node:assert/strict";
import { Order } from "blockly/python";
import * as ptMessages from "blockly/msg/pt-br";
import * as ruMessages from "blockly/msg/ru";
import { test } from "vitest";

import { CATEGORIES } from "../../../src/core/constructor/categories.ts";
import { localizeBlocks } from "../../../src/core/constructor/registry.ts";
import type { Locale } from "../../../src/core/shared/locale.ts";
import { Blockly, pythonGenerator } from "./harness.ts";

type Messages = { default?: Record<string, string> };
const MESSAGES: Record<Locale, Record<string, string>> = {
  ru: (ruMessages as unknown as Messages).default ?? (ruMessages as unknown as Record<string, string>),
  "pt-br": (ptMessages as unknown as Messages).default ?? (ptMessages as unknown as Record<string, string>),
};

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

test("the tooltips of functions speak of functions, not procedures", () => {
  const workspace = new Blockly.Workspace();
  try {
    Blockly.serialization.workspaces.load(
      {
        blocks: {
          languageVersion: 0,
          blocks: [
            { type: "procedures_defnoreturn", fields: { NAME: "башня" } },
            { type: "procedures_defreturn", fields: { NAME: "удвоить" } },
            { type: "procedures_callnoreturn", extraState: { name: "башня", params: [] } },
            { type: "procedures_callreturn", extraState: { name: "удвоить", params: [] } },
          ],
        },
      },
      workspace,
    );
    const blocks = workspace.getAllBlocks(false);
    assert.equal(blocks.length, 4);
    for (const block of blocks) {
      const tooltip = String(block.getTooltip());
      assert.match(tooltip, /функци/i, block.type);
      assert.doesNotMatch(tooltip, /процедур/i, block.type);
      if (block.type.startsWith("procedures_call")) {
        assert.ok(tooltip.includes(block.getFieldValue("NAME") as string), `${block.type}: ${tooltip}`);
      }
    }
  } finally {
    workspace.dispose();
  }
});

test("switching the language keeps the colour and hides the checkbox", () => {
  const useLocale = (locale: Locale): void => {
    Blockly.setLocale(MESSAGES[locale]);
    localizeBlocks({ Blockly, generator: pythonGenerator, Order }, locale);
  };
  const check = (): void => {
    const workspace = new Blockly.Workspace();
    try {
      const category = CATEGORIES.find(({ id }) => id === "functions");
      assert.ok(category);
      const colour = Blockly.utils.colour.parse(category.colour);
      assert.ok(colour);
      assert.notEqual(colour, workspace.newBlock("mc_list_map").getColour());
      const block = workspace.newBlock("procedures_defreturn");
      for (const type of ["procedures_defnoreturn", "procedures_callnoreturn", "procedures_callreturn"]) {
        assert.equal(workspace.newBlock(type).getColour(), colour);
      }
      assert.equal(block.getColour(), colour);
      const container = (
        block as unknown as { decompose: (w: Blockly.Workspace) => Blockly.Block }
      ).decompose(workspace);
      assert.equal(container.getInput("STATEMENT_INPUT"), null);
      assert.equal(Blockly.Blocks.procedures_ifreturn, undefined);
    } finally {
      workspace.dispose();
    }
  };
  try {
    useLocale("pt-br");
    check();
    useLocale("ru");
    check();
  } finally {
    useLocale("ru");
  }
});
