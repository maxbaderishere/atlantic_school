// A Python IDE project: the files in a versioned envelope, as the server keeps it
// (app/modules/projects/schemas.py). readPythonProject() is where an older `version` will be upgraded.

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

/**
 * What the API accepts in a Python project's files (GET /api/projects/python-rules).
 * @typedef {object} PythonRules
 * @property {string} entry_file
 * @property {string} file_name_pattern Matches a whole file name.
 * @property {string[]} reserved_modules Names a file cannot have without ".py".
 * @property {number} max_files
 * @property {number} max_file_bytes
 * @property {number} max_project_bytes
 */

/** Used when the rules cannot be loaded: the server still checks them when the project is saved. */
export const FALLBACK_RULES = Object.freeze({
  entry_file: ENTRY_FILE,
  file_name_pattern: "[A-Za-z_][A-Za-z0-9_]{0,31}\.py",
  reserved_modules: ["__main__", "atlantic_school", "js", "math", "mc", "pyodide", "random", "string", "time", "turtle"],
  max_files: 20,
  max_file_bytes: 100 * 1024,
  max_project_bytes: 512 * 1024,
});

/**
 * Loads the rules of Python files from the API; the fallback when the server cannot be asked.
 * @param {(url: string) => Promise<Response>} [fetchFn]
 * @returns {Promise<PythonRules>}
 */
export async function loadPythonRules(fetchFn = fetch) {
  try {
    const response = await fetchFn("/api/projects/python-rules");
    if (response.ok) {
      return await response.json();
    }
  } catch {
    // offline: the fallback below
  }
  return FALLBACK_RULES;
}

/**
 * @typedef {{ name: string } | { error: "bad_name" | "reserved" | "exists" | "too_many" | "entry", module?: string }}
 *   FileNameCheck The file name to use, or why the typed one cannot be used.
 */

/**
 * Checks a file name the student typed for a new file or a rename; ".py" is added when missing.
 * @param {string} typed What the student typed, such as "house" or "house.py".
 * @param {string[]} existing Names of the project's files now.
 * @param {PythonRules} rules
 * @param {string | null} [renaming] The file being renamed; null for a new file.
 * @returns {FileNameCheck}
 */
export function checkFileName(typed, existing, rules, renaming = null) {
  const trimmed = typed.trim();
  const name = trimmed.endsWith(".py") ? trimmed : `${trimmed}.py`;
  if (renaming === rules.entry_file) {
    return { error: "entry" };
  }
  if (!new RegExp(`^(?:${rules.file_name_pattern})$`).test(name)) {
    return { error: "bad_name" };
  }
  const module = name.slice(0, -".py".length);
  if (rules.reserved_modules.includes(module)) {
    return { error: "reserved", module };
  }
  if (name !== renaming && existing.includes(name)) {
    return { error: "exists" };
  }
  if (renaming === null && existing.length >= rules.max_files) {
    return { error: "too_many" };
  }
  return { name };
}
