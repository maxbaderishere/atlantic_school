// Blockly without a browser, with every McConstructor block installed in Russian:
// builds a workspace from JSON and returns the Python the page would run.

import * as Blockly from "blockly";
import { Order, pythonGenerator } from "blockly/python";
import * as ruMessages from "blockly/msg/ru";

import { installBlocks, workspaceToProgram, workspaceToPython } from "../../../static/js/constructor/registry.js";

Blockly.setLocale(ruMessages.default ?? ruMessages);
installBlocks({ Blockly, generator: pythonGenerator, Order }, "ru");

export { Blockly, pythonGenerator };

/**
 * A workspace with one "when run" and the blocks stacked under it.
 * @param {object[]} blocks Blocks in Blockly's JSON serialization, in order.
 * @returns {object} Workspace state for Blockly.serialization.workspaces.load.
 */
export function underWhenRun(blocks) {
  const chain = blocks.reduceRight(
    (next, block) => (next ? { ...block, next: { block: next } } : { ...block }),
    null,
  );
  const hat = { type: "mc_when_run", x: 0, y: 0, ...(chain ? { next: { block: chain } } : {}) };
  return { blocks: { languageVersion: 0, blocks: [hat] } };
}

/**
 * Generates the program of a workspace state.
 * @param {object} state Workspace state, as Blockly serializes it.
 * @returns {string} The Python the page would run.
 */
export function toPython(state) {
  const workspace = new Blockly.Workspace();
  try {
    Blockly.serialization.workspaces.load(state, workspace);
    return workspaceToPython(workspace, pythonGenerator);
  } finally {
    workspace.dispose();
  }
}

/**
 * Opens a workspace state for a test that needs the blocks themselves.
 * @param {object} state Workspace state, as Blockly serializes it.
 * @returns {{ workspace: any, program: import("../../../static/js/constructor/program.js").Program,
 *   dispose: () => void }}
 */
export function openWorkspace(state) {
  const workspace = new Blockly.Workspace();
  Blockly.serialization.workspaces.load(state, workspace);
  return {
    workspace,
    program: workspaceToProgram(workspace, pythonGenerator),
    dispose: () => workspace.dispose(),
  };
}

/**
 * The workspace of a block's example.
 * @param {import("../../../static/js/constructor/define.js").BlockExample} example
 * @returns {object}
 */
export function exampleState(example) {
  return example.workspace ?? underWhenRun(example.blocks ?? []);
}

/**
 * Every block type in a piece of Blockly JSON, nested blocks and shadows included.
 * @param {unknown} json
 * @returns {Set<string>}
 */
export function typesIn(json) {
  const types = new Set();
  const walk = (node) => {
    if (Array.isArray(node)) {
      node.forEach(walk);
    } else if (node && typeof node === "object") {
      if (typeof node.type === "string") {
        types.add(node.type);
      }
      Object.values(node).forEach(walk);
    }
  };
  walk(json);
  return types;
}

/**
 * The bodies of the script functions of a program, dedented, without their `global` line:
 * what the blocks under each "when run" gave. Examples of blocks are written this way.
 * @param {string} code A generated program.
 * @returns {string} The bodies one after another, a blank line between two.
 */
export function scriptBodies(code) {
  const bodies = [];
  let body = null;
  for (const line of code.split("\n")) {
    if (/^def \w+\(\):$/.test(line)) {
      body = [];
      bodies.push(body);
    } else if (body && line.startsWith("    ")) {
      if (body.length > 0 || !line.startsWith("    global ")) {
        body.push(line.slice(4));
      }
    } else {
      body = null;
    }
  }
  return bodies.map((lines) => `${lines.join("\n")}\n`).join("\n");
}
