// @vitest-environment node
// Projects: the workspace in a versioned envelope, and the draft that survives a language switch.

import assert from "node:assert/strict";
import { test } from "vitest";

import {
  PROJECT_FORMAT,
  PROJECT_VERSION,
  ProjectError,
  createDraftStore,
  readProject,
  toProject,
} from "../../../src/core/constructor/project.ts";
import { shadowText, type BlocklyJson } from "../../../src/core/constructor/define.ts";
import { replaceWorkspace } from "../../../src/core/constructor/workspace.ts";
import { Blockly, openWorkspace, toPython, underWhenRun } from "./harness.ts";

/** A Storage in memory. */
function memoryStorage(): Pick<Storage, "getItem" | "setItem" | "removeItem"> {
  const items = new Map<string, string>();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, String(value));
    },
    removeItem: (key) => {
      items.delete(key);
    },
  };
}

const PROGRAM = underWhenRun([
  { type: "variables_set", fields: { VAR: { name: "счёт" } }, inputs: { VALUE: shadowText("5") } },
  { type: "mc_message", inputs: { TEXT: shadowText("Olá") } },
]);

test("a project keeps the program, variables included", () => {
  const { workspace, program, dispose } = openWorkspace(PROGRAM);
  const project = toProject(Blockly, workspace);
  dispose();

  assert.equal(project.format, PROJECT_FORMAT);
  assert.equal(project.version, PROJECT_VERSION);
  assert.equal(toPython(JSON.parse(JSON.stringify(project.workspace)) as BlocklyJson), program.code);
});

test("readProject refuses what is not a project of this or an older version", () => {
  assert.throws(() => readProject(null), ProjectError);
  assert.throws(() => readProject({ format: "other", version: 1, workspace: {} }), ProjectError);
  assert.throws(
    () => readProject({ format: PROJECT_FORMAT, version: PROJECT_VERSION + 1, workspace: {} }),
    ProjectError,
  );
  assert.throws(() => readProject({ format: PROJECT_FORMAT, version: 1 }), ProjectError);
});

test("the draft survives one reload, then is gone", async () => {
  const storage = memoryStorage();
  const { workspace, dispose } = openWorkspace(PROGRAM);
  const project = toProject(Blockly, workspace);
  dispose();

  await createDraftStore(storage).save(project);
  assert.deepEqual(await createDraftStore(storage).load(), JSON.parse(JSON.stringify(project)));
  assert.equal(await createDraftStore(storage).load(), null);
});

test("a broken draft is ignored", async () => {
  const storage = memoryStorage();
  storage.setItem("mcconstructor:draft", "{not json");
  assert.equal(await createDraftStore(storage).load(), null);
});

test("a saved project replaces the workspace; a broken one leaves it as it was", () => {
  const { workspace, dispose } = openWorkspace(underWhenRun([]));
  const saved = toProject(Blockly, workspace);
  const { workspace: other, program, dispose: disposeOther } = openWorkspace(PROGRAM);
  const project = toProject(Blockly, other);
  disposeOther();

  replaceWorkspace(Blockly, workspace, readProject(JSON.parse(JSON.stringify(project))).workspace);
  assert.equal(toPython(toProject(Blockly, workspace).workspace), program.code);

  replaceWorkspace(Blockly, workspace, saved.workspace);
  const before = toProject(Blockly, workspace);
  assert.throws(() =>
    replaceWorkspace(Blockly, workspace, {
      blocks: { languageVersion: 0, blocks: [{ type: "no_such_block" }] },
    }),
  );
  assert.deepEqual(toProject(Blockly, workspace), before);
  dispose();
});
