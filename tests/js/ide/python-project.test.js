// A Python IDE project: the files in a versioned envelope.

import assert from "node:assert/strict";
import { test } from "node:test";

import {
  PYTHON_FORMAT, PYTHON_VERSION, PythonProjectError, readPythonProject, toPythonProject,
} from "../../../static/js/python-project.js";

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
