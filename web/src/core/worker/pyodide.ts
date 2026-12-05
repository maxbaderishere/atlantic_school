// The part of Pyodide's API the workers use. Pyodide itself comes from the CDN, not from npm.

/** A Python object held by JS: freed with destroy(). */
export interface PyProxy {
  destroy(): void;
}

/** A Python dict, used as the globals of a run. */
export interface PyDict extends PyProxy {
  set(key: string, value: unknown): void;
}

export interface Pyodide {
  globals: { get(name: "dict"): () => PyDict };
  FS: {
    mkdirTree(path: string): void;
    writeFile(path: string, data: string): void;
    analyzePath(path: string): { exists: boolean };
    stat(path: string): { mode: number };
    isDir(mode: number): boolean;
    unlink(path: string): void;
    readdir(path: string): string[];
    rmdir(path: string): void;
  };
  toPy(value: unknown): PyProxy;
  runPython(code: string, options?: { globals?: PyDict }): unknown;
}
