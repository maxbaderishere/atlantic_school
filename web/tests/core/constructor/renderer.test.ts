// The "mc" renderer puts the icons of a block (the gear of "if") at the end of its first row.
// Runs in the jsdom environment of vitest: jsdom has no fonts or layout, but Blockly measures with
// its fallback widths, which is enough for the order of the elements of a row (the spacers between
// elements are left out).

import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { RENDERER_NAME, registerRenderer } from "../../../src/core/constructor/renderer.ts";
import { Blockly } from "./harness.ts";

type Measurable = Blockly.blockRendering.Measurable;
type RenderInfo = Blockly.blockRendering.RenderInfo;

/** A workspace rendered by the "mc" renderer. */
function renderedWorkspace(): { workspace: Blockly.WorkspaceSvg; dispose: () => void } {
  registerRenderer(Blockly);
  const container = document.createElement("div");
  document.body.appendChild(container);
  const workspace = Blockly.inject(container, { renderer: RENDERER_NAME });
  return {
    workspace,
    dispose: () => {
      workspace.dispose();
      container.remove();
    },
  };
}

function block(workspace: Blockly.WorkspaceSvg, type: string, extraState?: object): Blockly.BlockSvg {
  const b = Blockly.serialization.blocks.append(
    { type, ...(extraState ? { extraState } : {}) },
    workspace,
  ) as Blockly.BlockSvg;
  b.initSvg();
  b.render();
  return b;
}

/** The info of a block as the renderer of the workspace builds it. */
function infoOf(workspace: Blockly.WorkspaceSvg, b: Blockly.BlockSvg): RenderInfo {
  const renderer = workspace.getRenderer() as unknown as {
    makeRenderInfo_(block: Blockly.BlockSvg): RenderInfo;
  };
  return renderer.makeRenderInfo_(b);
}

/**
 * The elements of the rows of a measured block, spacers left out.
 * @param info A RenderInfo that has measured.
 * @returns Per row: the kind of each element.
 */
function rowKinds(info: RenderInfo): string[][] {
  const { Types } = Blockly.blockRendering;
  const kind = (elem: Measurable): string => {
    if (Types.isIcon(elem)) return "icon";
    if (Types.isField(elem)) return "field";
    if (Types.isInlineInput(elem)) return "inline-input";
    if (Types.isExternalInput(elem)) return "external-input";
    if (Types.isStatementInput(elem)) return "statement";
    return "other";
  };
  return info.inputRows.map((row) => row.elements.filter((elem) => !Types.isSpacer(elem)).map(kind));
}

describe("the mc renderer", () => {
  test("registerRenderer twice does not fail", () => {
    registerRenderer(Blockly);
    registerRenderer(Blockly);
    assert.ok(Blockly.registry.hasItem(Blockly.registry.Type.RENDERER, RENDERER_NAME));
  });

  test("the icon of 'if' follows its label and condition", () => {
    const { workspace, dispose } = renderedWorkspace();
    try {
      const b = block(workspace, "controls_if", { hasElse: true });
      assert.equal(b.getIcons().length, 1);
      const info = infoOf(workspace, b);
      info.measure();
      const rows = rowKinds(info);
      const first = rows[0]!;
      assert.equal(first.at(-1), "icon");
      assert.ok(first.indexOf("field") < first.indexOf("icon"));
      assert.ok(first.findIndex((k) => k.endsWith("-input")) < first.indexOf("icon"));
      // the other rows have no icon: "else if" and "else" start at the same edge
      assert.ok(rows.slice(1).every((row) => !row.includes("icon")));
    } finally {
      dispose();
    }
  });

  test("a block without icons has the rows of zelos", () => {
    const { workspace, dispose } = renderedWorkspace();
    try {
      const b = block(workspace, "mc_message");
      assert.equal(b.getIcons().length, 0);
      const mine = infoOf(workspace, b);
      mine.measure();
      const zelos = new Blockly.zelos.RenderInfo(workspace.getRenderer() as Blockly.zelos.Renderer, b);
      zelos.measure();
      assert.deepEqual(rowKinds(mine), rowKinds(zelos));
      const names = (info: RenderInfo): string[][] =>
        info.rows.map((row) => row.elements.map((elem) => elem.constructor.name));
      assert.deepEqual(names(mine), names(zelos));
    } finally {
      dispose();
    }
  });

  test.each([
    ["procedures_defnoreturn", "procedures_callnoreturn"],
    ["procedures_defreturn", "procedures_callreturn"],
  ])("%s has its call arguments on one row", (definitionType, callType) => {
    const { workspace, dispose } = renderedWorkspace();
    try {
      const params = ["x", "y", "z"];
      const definition = block(workspace, definitionType, { params: params.map((name) => ({ name })) });
      const name = definition.getField("NAME")?.getText();
      assert.ok(name);
      const call = block(workspace, callType, { name, params });
      const info = infoOf(workspace, call);
      info.measure();
      const rows = rowKinds(info);
      assert.deepEqual(
        rows.map((row) => row.filter((kind) => kind.endsWith("-input"))).filter((row) => row.length),
        [["inline-input", "inline-input", "inline-input"]],
      );
    } finally {
      dispose();
    }
  });
});
