// The student's files in Pyodide's file system: written for each run into a folder of their own,
// emptied first, so a file deleted in the editor is not importable any more; the folder is first on
// sys.path, and the modules of this and the last run are dropped from sys.modules, so an edited file
// is imported anew. Used by py-worker.js.

import type { Pyodide } from "./pyodide.ts";

/** Where the student's files are written for a run; nothing else lives there. */
export const PROJECT_DIR = "/home/project";

/**
 * Puts the project folder first on sys.path and forgets the student's modules imported by earlier
 * runs, so an edited or deleted file is not taken from the cache.
 * Receives the folder as `_dir` and the module names as the global `_modules`.
 */
const PREPARE_IMPORTS = `
import importlib, sys
if _dir in sys.path:
    sys.path.remove(_dir)
sys.path.insert(0, _dir)
for _name in _modules:
    sys.modules.pop(_name, None)
importlib.invalidate_caches()
`;

/**
 * @param pyodide A loaded Pyodide.
 */
export function createProjectFiles(pyodide: Pyodide) {
  /** Module names of the last run's files: forgotten even if the file is gone now. */
  let lastModules: string[] = [];

  /**
   * Replaces the contents of PROJECT_DIR with the editor's files and makes `import` see them afresh.
   * @param files File name -> source code.
   */
  function write(files: Record<string, string>) {
    const modules = Object.keys(files)
      .filter((name) => name.endsWith(".py"))
      .map((name) => name.slice(0, -".py".length));
    removeTree(PROJECT_DIR);
    pyodide.FS.mkdirTree(PROJECT_DIR);
    for (const [name, code] of Object.entries(files)) {
      pyodide.FS.writeFile(`${PROJECT_DIR}/${name}`, code);
    }

    const scope = pyodide.globals.get("dict")();
    const names = pyodide.toPy([...new Set([...lastModules, ...modules])]);
    try {
      scope.set("_dir", PROJECT_DIR);
      scope.set("_modules", names);
      pyodide.runPython(PREPARE_IMPORTS, { globals: scope });
    } finally {
      names.destroy();
      scope.destroy();
    }
    lastModules = modules;
  }

  /**
   * Deletes a file or a folder with everything in it (__pycache__ too); nothing when it is not there.
   * @param path
   */
  function removeTree(path: string) {
    const { FS } = pyodide;
    if (!FS.analyzePath(path).exists) {
      return;
    }
    if (!FS.isDir(FS.stat(path).mode)) {
      FS.unlink(path);
      return;
    }
    for (const name of FS.readdir(path)) {
      if (name !== "." && name !== "..") {
        removeTree(`${path}/${name}`);
      }
    }
    FS.rmdir(path);
  }

  return { write };
}
