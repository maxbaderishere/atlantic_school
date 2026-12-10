// A Python IDE project: the files in a versioned envelope, as the server keeps it
// (app/modules/projects/schemas.py). readPythonProject() is where an older `version` will be upgraded.

import type { components } from "../api/schema.ts";
import { ENTRY_FILE } from "./protocol.ts";

export const PYTHON_FORMAT = "python";
export const PYTHON_VERSION = 1;

export interface PythonProject {
  format: typeof PYTHON_FORMAT;
  version: number;
  /** File name -> text; main.py runs. */
  files: Record<string, string>;
}

export class PythonProjectError extends Error {}

/**
 * @param files
 */
export function toPythonProject(files: Record<string, string>): PythonProject {
  return { format: PYTHON_FORMAT, version: PYTHON_VERSION, files: { ...files } };
}

/**
 * Checks a project read from the server and returns its files.
 * @param value
 * @throws {PythonProjectError} Not a Python project, one from a newer page, or without main.py.
 */
export function readPythonProject(value: unknown): Record<string, string> {
  const project = value as Partial<Record<keyof PythonProject, unknown>> | null | undefined;
  if (!project || typeof project !== "object" || project.format !== PYTHON_FORMAT) {
    throw new PythonProjectError("Not a Python project");
  }
  const version = project.version as number;
  if (!Number.isInteger(version) || version < 1 || version > PYTHON_VERSION) {
    throw new PythonProjectError(`Unsupported project version: ${version}`);
  }
  const files = project.files as Record<string, unknown> | null | undefined;
  if (
    !files ||
    typeof files !== "object" ||
    typeof files[ENTRY_FILE] !== "string" ||
    Object.values(files).some((text) => typeof text !== "string")
  ) {
    throw new PythonProjectError(`The project has no ${ENTRY_FILE}`);
  }
  return { ...files } as Record<string, string>;
}

/**
 * What the API accepts in a Python project's files (GET /api/projects/python-rules); the server
 * sends every field.
 */
export type PythonRules = Required<components["schemas"]["PythonProjectRules"]>;

/** Used when the rules cannot be loaded: the server still checks them when the project is saved. */
export const FALLBACK_RULES: Readonly<PythonRules> = Object.freeze({
  entry_file: ENTRY_FILE,
  file_name_pattern: "[A-Za-z_][A-Za-z0-9_]{0,31}.py",
  reserved_modules: [
    "__main__",
    "atlantic_school",
    "js",
    "math",
    "mc",
    "pyodide",
    "random",
    "string",
    "time",
    "turtle",
  ],
  max_files: 20,
  max_file_bytes: 100 * 1024,
  max_project_bytes: 512 * 1024,
});

/**
 * Loads the rules of Python files from the API; the fallback when the server cannot be asked.
 * @param fetchFn
 */
export async function loadPythonRules(
  fetchFn: (url: string) => Promise<Response> = fetch,
): Promise<PythonRules> {
  try {
    const response = await fetchFn("/api/projects/python-rules");
    if (response.ok) {
      return (await response.json()) as PythonRules;
    }
  } catch {
    // offline: the fallback below
  }
  return FALLBACK_RULES;
}

/** The file name to use, or why the typed one cannot be used. */
export type FileNameCheck =
  { name: string } | { error: "bad_name" | "reserved" | "exists" | "too_many" | "entry"; module?: string };

/**
 * Checks a file name the student typed for a new file or a rename; ".py" is added when missing.
 * @param typed What the student typed, such as "house" or "house.py".
 * @param existing Names of the project's files now.
 * @param rules
 * @param renaming The file being renamed; null for a new file.
 */
export function checkFileName(
  typed: string,
  existing: string[],
  rules: PythonRules,
  renaming: string | null = null,
): FileNameCheck {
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
