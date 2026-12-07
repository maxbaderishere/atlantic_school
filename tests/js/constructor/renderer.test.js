// The "mc" renderer puts the icons of a block (the gear of "if") at the end of its first row.
// Blockly needs a DOM to render, so the tests run in jsdom. jsdom has no fonts or layout, but it
// measures: text widths come out from Blockly's fallback, which is enough for the order of the
// elements of a row (the spacers between elements are left out).

import assert from "node:assert/strict";
import { test } from "node:test";

import { Blockly } from "./harness.js";
import { RENDERER_NAME, registerRenderer } from "../../../static/js/constructor/renderer.js";

let jsdom = null;
try {
  jsdom = await import("jsdom");
} catch {
  // jsdom is a dependency of web/ only: without it these tests are skipped
}
const SKIP = jsdom === null;

/** What Blockly asks of the browser to render a block. */
const BROWSER_GLOBALS = [
  "window", "document", "Node", "Element", "HTMLElement", "SVGElement", "DOMParser",
  "XMLSerializer", "MutationObserver", "getComputedStyle",
];

/**
 * A workspace rendered by the "mc" renderer in jsdom.
 * @returns {{ workspace: any, dispose: () => void }}
 */
function renderedWorkspace() {
  const dom = new jsdom.JSDOM("<!doctype html><div id='c'></div>", { pretendToBeVisual: true });
  for (const name of BROWSER_GLOBALS) {
    Object.defineProperty(globalThis, name, { value: dom.window[name], configurable: true, writable: true });
  }
  registerRenderer(Blockly);
  const workspace = Blockly.inject(dom.window.document.getElementById("c"), { renderer: RENDERER_NAME });
  return { workspace, dispose: () => { workspace.dispose(); dom.window.close(); } };
}

/**
 * @param {any} workspace
 * @param {string} type
 * @param {object} [extraState]
 * @returns {any} A rendered block.
 */
function block(workspace, type, extraState) {
  const state = { type, ...(extraState ? { extraState } : {}) };
  const b = Blockly.serialization.blocks.append(state, workspace);
  b.initSvg();
  b.render();
  return b;
}

/**
 * The elements of the rows of a measured block, spacers left out.
 * @param {any} info A RenderInfo that has measured.
 * @returns {string[][]} Per row: the kind of each element.
 */
function rowKinds(info) {
  const { Types } = Blockly.blockRendering;
  const kind = (elem) => {
    if (Types.isIcon(elem)) return "icon";
    if (Types.isField(elem)) return "field";
    if (Types.isInlineInput(elem)) return "inline-input";
    if (Types.isExternalInput(elem)) return "external-input";
    if (Types.isStatementInput(elem)) return "statement";
    return "other";
  };
  return info.inputRows.map((row) => row.elements.filter((elem) => !Types.isSpacer(elem)).map(kind));
}

test("registerRenderer twice does not fail", { skip: SKIP }, () => {
  registerRenderer(Blockly);
  registerRenderer(Blockly);
  assert.ok(Blockly.registry.hasItem(Blockly.registry.Type.RENDERER, RENDERER_NAME));
});

test("the icon of 'if' follows its label and condition", { skip: SKIP }, () => {
  const { workspace, dispose } = renderedWorkspace();
  try {
    const b = block(workspace, "controls_if", { hasElse: true });
    assert.equal(b.getIcons().length, 1);
    const info = workspace.getRenderer().makeRenderInfo_(b);
    info.measure();
    const first = rowKinds(info)[0];
    assert.equal(first.at(-1), "icon");
    assert.ok(first.indexOf("field") < first.indexOf("icon"));
    assert.ok(first.some((kind) => kind.endsWith("-input")) && first.indexOf("icon") > first.findIndex((k) => k.endsWith("-input")));
    // the other rows have no icon: "else if" and "else" start at the same edge
    assert.ok(rowKinds(info).slice(1).every((row) => !row.includes("icon")));
  } finally {
    dispose();
  }
});

test("a block without icons has the rows of zelos", { skip: SKIP }, () => {
  const { workspace, dispose } = renderedWorkspace();
  try {
    const b = block(workspace, "mc_message");
    assert.equal(b.getIcons().length, 0);
    const mine = workspace.getRenderer().makeRenderInfo_(b);
    mine.measure();
    const zelos = new Blockly.zelos.RenderInfo(workspace.getRenderer(), b);
    zelos.measure();
    assert.deepEqual(rowKinds(mine), rowKinds(zelos));
    assert.deepEqual(
      mine.rows.map((row) => row.elements.map((elem) => elem.constructor.name)),
      zelos.rows.map((row) => row.elements.map((elem) => elem.constructor.name)),
    );
  } finally {
    dispose();
  }
});
