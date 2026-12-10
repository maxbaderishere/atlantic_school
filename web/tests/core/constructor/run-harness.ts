// Helpers of the run*.test.ts scenarios: blocks -> generated Python -> the real `mc` module with a fake server.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";

import { plug, shadowMaterial, shadowNumber } from "../../../src/core/constructor/define.ts";
import type { BlocklyJson } from "../../../src/core/constructor/define.ts";
import { explainError, locateError } from "../../../src/core/constructor/errors.ts";
import { BLOCK_BY_TYPE } from "../../../src/core/constructor/registry.ts";
import type { ErrorDetails } from "../../../src/core/protocol.ts";
import { ROOT } from "../../paths.ts";
import { openWorkspace, underWhenRun } from "./harness.ts";

export const PYLIB = path.join(ROOT, "pylib");
export const RUNNER = path.join(import.meta.dirname, "run_program.py");

const probe = spawnSync("python", ["-I", "-c", "import sys; print(sys.version_info >= (3, 12))"], {
  encoding: "utf-8",
});
export const SKIP = probe.error || probe.stdout.trim() !== "True" ? "needs python 3.12+ on PATH" : false;

/** What a program run reports (see run_program.py). */
export interface RunResult {
  requests: { type: string; name: string; args: Record<string, unknown> }[];
  output: string;
  error: ErrorDetails | null;
  stopped: boolean;
  slept: number[];
}

/**
 * Runs a program with the real mc module.
 * @param code
 * @param responses See run_program.py.
 * @param options maxRequests: stop the program after so many commands.
 */
export function runPython(
  code: string,
  responses: Record<string, object> = {},
  { maxRequests }: { maxRequests?: number } = {},
): RunResult {
  const run = spawnSync("python", ["-I", RUNNER, PYLIB], {
    input: JSON.stringify({ code, responses, max_requests: maxRequests }),
    encoding: "utf-8",
  });
  assert.equal(run.status, 0, run.stderr);
  return JSON.parse(run.stdout) as RunResult;
}

/** A run of blocks: what `runPython` reports, the program, and where the error points. */
export type BlocksRun = RunResult & {
  code: string;
  blockId: string | null;
  input: string | null;
  pluggedId: string | null;
  message: string;
};

/**
 * Blocks -> Python -> run for a whole workspace; also where the error points and what the student reads.
 * @param state Workspace state, as Blockly serializes it.
 * @param responses
 * @param options maxRequests: stop the program after so many commands.
 */
export function runWorkspace(
  state: BlocklyJson,
  responses?: Record<string, object>,
  options?: { maxRequests?: number },
): BlocksRun {
  const { workspace, program, dispose } = openWorkspace(state);
  try {
    const result = runPython(program.code, responses, options);
    if (!result.error) {
      return { ...result, code: program.code, blockId: null, input: null, pluggedId: null, message: "" };
    }
    const { blockId, input } = locateError(program, result.error);
    const block = blockId ? workspace.getBlockById(blockId) : null;
    const descriptor = block ? BLOCK_BY_TYPE.get(block.type) : undefined;
    const arg = input ? descriptor?.docs.ru.args?.[input] : null;
    const plugged = input && block?.getInput(input) ? block.getInputTargetBlock(input) : null;
    return {
      ...result,
      code: program.code,
      blockId,
      input,
      pluggedId: plugged && !plugged.isShadow() ? plugged.id : null,
      message: explainError(result.error, "ru", { arg }),
    };
  } finally {
    dispose();
  }
}

/**
 * Blocks -> Python -> run; also where the error points and what the student reads.
 * @param blocks Stacked under "when run".
 * @param responses
 */
export function runBlocks(blocks: BlocklyJson[], responses?: Record<string, object>): BlocksRun {
  return runWorkspace(underWhenRun(blocks), responses);
}

/** A "get variable" block as an input. */
export const variable = (name: string, id?: string) =>
  plug({ type: "variables_get", id, fields: { VAR: { name } } });
/** A "set variable" block. */
export const setVariable = (name: string, value: BlocklyJson, id?: string) => ({
  type: "variables_set",
  id,
  fields: { VAR: { name } },
  inputs: { VALUE: value },
});
/** Blocks that make variable `name` an empty list and add each number to its end. */
export const filledList = (name: string, ...items: number[]): BlocklyJson[] => [
  setVariable(name, plug({ type: "mc_list_empty" })),
  ...items.map((item) => ({
    type: "mc_list_append",
    inputs: { ITEM: shadowNumber(item), LIST: variable(name) },
  })),
];
/** An "a + b" block as an input. */
export const add = (a: BlocklyJson, b: BlocklyJson) => plug({ type: "mc_math_add", inputs: { A: a, B: b } });
/** A "place block" block at the given coordinates. */
export const placeAt = (
  id: string,
  x: BlocklyJson,
  y: BlocklyJson,
  z: BlocklyJson,
  block: BlocklyJson = shadowMaterial("stone"),
) => ({
  type: "mc_place",
  id,
  inputs: { BLOCK: block, X: x, Y: y, Z: z },
});
/** The answer of `player.position`. */
export const POSITION = { data: { x: 10.7, y: 64, z: -3.2, yaw: 90, pitch: 0 } };

/** A "repeat" block with a body. */
export const repeat = (times: number, body: BlocklyJson) => ({
  type: "controls_repeat_ext",
  inputs: { TIMES: shadowNumber(times), DO: plug(body) },
});
/** The texts of the "say" commands a run sent. */
export const said = (result: RunResult) => result.requests.map((request) => request.args.text);

/**
 * A "say in chat" block.
 * @param text Input with the text.
 * @param id Block id, to see where an error points.
 */
export const say = (text: BlocklyJson, id?: string) => ({ type: "mc_message", id, inputs: { TEXT: text } });

/**
 * A "when run" block with the blocks stacked under it.
 * @param blocks In order.
 */
export function whenRun(blocks: BlocklyJson[]): BlocklyJson {
  return (underWhenRun(blocks).blocks as { blocks: BlocklyJson[] }).blocks[0]!;
}

/**
 * A workspace of top blocks, left to right.
 * @param tops
 */
export function workspaceOf(...tops: BlocklyJson[]): BlocklyJson {
  return {
    blocks: { languageVersion: 0, blocks: tops.map((block, n) => ({ ...block, x: n * 400, y: 0 })) },
  };
}

/**
 * Blocks one under another through `next`.
 * @param blocks At least one.
 * @returns The first block of the chain.
 */
export function chain(blocks: BlocklyJson[]): BlocklyJson {
  const first = blocks.reduceRight<BlocklyJson | null>(
    (next, block) => (next ? { ...block, next: { block: next } } : { ...block }),
    null,
  );
  assert.ok(first, "a chain needs a block");
  return first;
}

/**
 * A function definition without a value.
 * @param name
 * @param params Parameter names.
 * @param body Blocks of the body, in order.
 * @param id
 */
export const defineFunction = (name: string, params: string[], body: BlocklyJson[], id?: string) => ({
  type: "procedures_defnoreturn",
  id,
  fields: { NAME: name },
  extraState: { params: params.map((p) => ({ name: p })) },
  ...(body.length > 0 ? { inputs: { STACK: { block: chain(body) } } } : {}),
});

/**
 * A function definition that gives a value.
 * @param name
 * @param params Parameter names.
 * @param body Blocks of the body, in order.
 * @param result Input with the value (`plug(...)` or a shadow).
 * @param id
 */
export const defineValueFunction = (
  name: string,
  params: string[],
  body: BlocklyJson[],
  result: BlocklyJson,
  id?: string,
) => ({
  type: "procedures_defreturn",
  id,
  fields: { NAME: name },
  extraState: { params: params.map((p) => ({ name: p })) },
  inputs: { ...(body.length > 0 ? { STACK: { block: chain(body) } } : {}), RETURN: result },
});

const callParts = (name: string, args: Record<string, BlocklyJson>) => ({
  extraState: { name, params: Object.keys(args) },
  inputs: Object.fromEntries(Object.values(args).map((value, n) => [`ARG${n}`, value])),
});

/**
 * A call of a function as a command.
 * @param name
 * @param args Values by parameter name, in the order of the parameters.
 * @param id
 */
export const callFunction = (name: string, args: Record<string, BlocklyJson> = {}, id?: string) => ({
  type: "procedures_callnoreturn",
  id,
  ...callParts(name, args),
});

/**
 * A call of a function as a value, an input of another block.
 * @param name
 * @param args Values by parameter name, in the order of the parameters.
 * @param id
 */
export const callValue = (name: string, args: Record<string, BlocklyJson> = {}, id?: string) =>
  plug({ type: "procedures_callreturn", id, ...callParts(name, args) });

/**
 * A block that makes a turtle in a variable.
 * @param name Variable name.
 * @param id
 */
export const createTurtle = (name: string, id?: string) => ({
  type: "mc_turtle_create",
  id,
  fields: { VAR: { name } },
});

/**
 * A "choose turtle" block with the actions inside.
 * @param turtle Input with the turtle, usually `variable("...")`.
 * @param body Action blocks, in order.
 * @param id
 */
export const chooseTurtle = (turtle: BlocklyJson, body: BlocklyJson[], id?: string) => ({
  type: "mc_turtle_select",
  id,
  inputs: { TURTLE: turtle, ...(body.length > 0 ? { DO: plug(chain(body)) } : {}) },
});

/**
 * A turtle action block.
 * @param action The part of the type after `mc_turtle_`.
 * @param inputs
 * @param id
 */
export const turtleDo = (action: string, inputs: Record<string, BlocklyJson> = {}, id?: string) => ({
  type: `mc_turtle_${action}`,
  id,
  ...(Object.keys(inputs).length > 0 ? { inputs } : {}),
});
