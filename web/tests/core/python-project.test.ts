// A Python IDE project: the files in a versioned envelope.

import assert from "node:assert/strict";
import { test } from "vitest";

import {
  FALLBACK_RULES,
  PYTHON_FORMAT,
  PYTHON_VERSION,
  PythonProjectError,
  checkFileName,
  loadPythonRules,
  readPythonProject,
  toPythonProject,
} from "../../src/core/python-project.ts";

test("files go into the envelope and come back", () => {
  const files = { "main.py": "print(1)\n", "house.py": "SIZE = 5\n" };
  const project = toPythonProject(files);

  assert.equal(project.format, PYTHON_FORMAT);
  assert.equal(project.version, PYTHON_VERSION);
  assert.deepEqual(readPythonProject(JSON.parse(JSON.stringify(project))), files);
});

test("what is not a Python project of this or an older version is refused", () => {
  for (const value of [
    null,
    { format: "mcconstructor", version: 1, files: { "main.py": "" } },
    { format: PYTHON_FORMAT, version: PYTHON_VERSION + 1, files: { "main.py": "" } },
    { format: PYTHON_FORMAT, version: 1, files: { "other.py": "" } },
    { format: PYTHON_FORMAT, version: 1, files: { "main.py": "", "x.py": 5 } },
  ]) {
    assert.throws(() => readPythonProject(value), PythonProjectError, JSON.stringify(value));
  }
});

const RULES = { ...FALLBACK_RULES, reserved_modules: ["mc", "random"], max_files: 3 };

test("a typed file name gets .py and is checked against the rules", () => {
  const files = ["main.py", "house.py"];

  assert.deepEqual(checkFileName(" tower ", files, RULES), { name: "tower.py" });
  assert.deepEqual(checkFileName("tower.py", files, RULES), { name: "tower.py" });
  assert.deepEqual(checkFileName("my house", files, RULES), { error: "bad_name" });
  assert.deepEqual(checkFileName("2house", files, RULES), { error: "bad_name" });
  assert.deepEqual(checkFileName("дом", files, RULES), { error: "bad_name" });
  assert.deepEqual(checkFileName("", files, RULES), { error: "bad_name" });
  assert.deepEqual(checkFileName("random", files, RULES), { error: "reserved", module: "random" });
  assert.deepEqual(checkFileName("house", files, RULES), { error: "exists" });
  assert.deepEqual(checkFileName("x", [...files, "y.py"], RULES), { error: "too_many" });
});

test("a rename keeps the count, may keep the name and never touches main.py", () => {
  const files = ["main.py", "house.py", "tower.py"];

  assert.deepEqual(checkFileName("castle", files, RULES, "house.py"), { name: "castle.py" });
  assert.deepEqual(checkFileName("house", files, RULES, "house.py"), { name: "house.py" });
  assert.deepEqual(checkFileName("tower", files, RULES, "house.py"), { error: "exists" });
  assert.deepEqual(checkFileName("start", files, RULES, "main.py"), { error: "entry" });
});

test("the rules come from the API, or the fallback when it cannot be asked", async () => {
  const served = { ...FALLBACK_RULES, max_files: 7 };
  const ok = async () => new Response(JSON.stringify(served), { status: 200 });
  const down = async () => {
    throw new TypeError("offline");
  };
  const broken = async () => new Response("", { status: 500 });

  assert.deepEqual(await loadPythonRules(ok), served);
  assert.equal(await loadPythonRules(down), FALLBACK_RULES);
  assert.equal(await loadPythonRules(broken), FALLBACK_RULES);
});
