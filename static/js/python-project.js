// A Python IDE project: the files in a versioned envelope, as the server keeps it
// (app/schemas/projects.py). readPythonProject() is where an older `version` will be upgraded.

import { ENTRY_FILE } from "./protocol.js";

export const PYTHON_FORMAT = "python";
export const PYTHON_VERSION = 1;

/**
 * @typedef {object} PythonProject
 * @property {typeof PYTHON_FORMAT} format
 * @property {number} version
 * @property {Record<string, string>} files File name -> text; main.py runs.
 */

export class PythonProjectError extends Error {}

/**
 * @param {Record<string, string>} files
 * @returns {PythonProject}
 */
export function toPythonProject(files) {
  return { format: PYTHON_FORMAT, version: PYTHON_VERSION, files: { ...files } };
}

/**
 * Checks a project read from the server and returns its files.
 * @param {unknown} value
 * @returns {Record<string, string>}
 * @throws {PythonProjectError} Not a Python project, one from a newer page, or without main.py.
 */
export function readPythonProject(value) {
  if (!value || typeof value !== "object" || value.format !== PYTHON_FORMAT) {
    throw new PythonProjectError("Not a Python project");
  }
  if (!Number.isInteger(value.version) || value.version < 1 || value.version > PYTHON_VERSION) {
    throw new PythonProjectError(`Unsupported project version: ${value.version}`);
  }
  const files = value.files;
  if (!files || typeof files !== "object" || typeof files[ENTRY_FILE] !== "string"
      || Object.values(files).some((text) => typeof text !== "string")) {
    throw new PythonProjectError(`The project has no ${ENTRY_FILE}`);
  }
  return { ...files };
}
