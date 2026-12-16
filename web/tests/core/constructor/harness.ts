// Blockly without a browser, with every McConstructor block installed in Russian:
// builds a workspace from JSON and returns the Python the page would run.
// A warning from Blockly while loading blocks is an error: it skips what it cannot load.

import * as Blockly from "blockly";
import { Order, pythonGenerator } from "blockly/python";
import * as ruMessages from "blockly/msg/ru";
import { vi } from "vitest";

import {
  installBlocks,
  workspaceToProgram,
  workspaceToPython,
} from "../../../src/core/constructor/registry.ts";
import type { BlockExample, BlocklyJson } from "../../../src/core/constructor/define.ts";
import type { Program } from "../../../src/core/constructor/program.ts";

const messages = ruMessages as unknown as { default?: Record<string, string> };
Blockly.setLocale(messages.default ?? (ruMessages as unknown as Record<string, string>));
installBlocks({ Blockly, generator: pythonGenerator, Order }, "ru");

export { Blockly, pythonGenerator };

/**
 * Runs `action` and throws if Blockly warned meanwhile: Blockly skips what it cannot load
 * (a dropdown value it does not have, a field or an input the block has not) with a warning.
 * @param action
 */
export function failOnBlocklyWarnings<T>(action: () => T): T {
  const warnings: string[] = [];
  const spy = vi.spyOn(console, "warn").mockImplementation((...args: unknown[]) => {
    warnings.push(args.map(String).join(" "));
  });
  let result: T;
  try {
    result = action();
  } finally {
    spy.mockRestore();
  }
  if (warnings.length > 0) {
    throw new Error(`Blockly warned while loading blocks: ${warnings.join("; ")}`);
  }
  return result;
}

/**
 * A workspace with one "when run" and the blocks stacked under it.
 * @param blocks Blocks in Blockly's JSON serialization, in order.
 * @returns Workspace state for Blockly.serialization.workspaces.load.
 */
export function underWhenRun(blocks: BlocklyJson[]): BlocklyJson {
  const chain = blocks.reduceRight<BlocklyJson | null>(
    (next, block) => (next ? { ...block, next: { block: next } } : { ...block }),
    null,
  );
  const hat = { type: "mc_when_run", x: 0, y: 0, ...(chain ? { next: { block: chain } } : {}) };
  return { blocks: { languageVersion: 0, blocks: [hat] } };
}

/**
 * Generates the program of a workspace state.
 * @param state Workspace state, as Blockly serializes it.
 * @returns The Python the page would run.
 */
export function toPython(state: BlocklyJson): string {
  const workspace = new Blockly.Workspace();
  try {
    failOnBlocklyWarnings(() => Blockly.serialization.workspaces.load(state, workspace));
    return workspaceToPython(workspace, pythonGenerator);
  } finally {
    workspace.dispose();
  }
}

/**
 * Opens a workspace state for a test that needs the blocks themselves.
 * @param state Workspace state, as Blockly serializes it.
 */
export function openWorkspace(state: BlocklyJson): {
  workspace: Blockly.Workspace;
  program: Program;
  dispose: () => void;
} {
  const workspace = new Blockly.Workspace();
  failOnBlocklyWarnings(() => Blockly.serialization.workspaces.load(state, workspace));
  return {
    workspace,
    program: workspaceToProgram(workspace, pythonGenerator),
    dispose: () => {
      workspace.dispose();
    },
  };
}

/**
 * The workspace of a block's example.
 * @param example
 */
export function exampleState(example: BlockExample): BlocklyJson {
  return example.workspace ?? underWhenRun(example.blocks ?? []);
}

/**
 * Every block type in a piece of Blockly JSON, nested blocks and shadows included.
 * @param json
 */
export function typesIn(json: unknown): Set<string> {
  const types = new Set<string>();
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) {
      node.forEach(walk);
    } else if (node && typeof node === "object") {
      const record = node as Record<string, unknown>;
      if (typeof record.type === "string") {
        types.add(record.type);
      }
      Object.values(record).forEach(walk);
    }
  };
  walk(json);
  return types;
}

/**
 * What the blocks gave, in pieces: first the functions of the student, then the body of each script.
 * Examples of blocks are written this way.
 *  - A function is a top-level `def name(...):` that is not `def script...():`, whole: its indents,
 *    its `global` line and its `yield`s stay.
 *  - A script body is dedented and has no `global` line.
 * @param code A generated program.
 * @returns The pieces one after another, a blank line between two.
 */
export function scriptBodies(code: string): string {
  const functions: string[][] = [];
  const bodies: string[][] = [];
  let piece: string[] | null = null;
  let isScript = false;
  for (const line of code.split("\n")) {
    if (/^def \S.*:$/.test(line)) {
      isScript = /^def script\d*\(\):$/.test(line);
      piece = isScript ? [] : [line];
      (isScript ? bodies : functions).push(piece);
    } else if (piece && line.startsWith("    ")) {
      if (!isScript) {
        piece.push(line);
      } else if (piece.length > 0 || !line.startsWith("    global ")) {
        piece.push(line.slice(4));
      }
    } else {
      piece = null;
    }
  }
  return [...functions, ...bodies].map((lines) => `${lines.join("\n")}\n`).join("\n");
}
