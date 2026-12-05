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
  runPythonAsync(code: string, options?: { globals?: PyDict; filename?: string }): Promise<unknown>;
  setInterruptBuffer(buffer: Uint8Array): void;
  unpackArchive(buffer: ArrayBuffer, format: "zip"): void;
  loadPackage(name: string): Promise<unknown>;
  ffi: { PythonError: new (...args: never[]) => Error };
}

/** What loadPyodide() takes besides indexURL: where print() output goes, in whole lines. */
export interface PyodideOptions {
  stdout?: (text: string) => void;
  stderr?: (text: string) => void;
}

/**
 * Loads Pyodide from the CDN: it is big, so it stays out of the bundle.
 * @param url Folder of the Pyodide distribution, also its indexURL.
 * @param options The rest of loadPyodide()'s arguments.
 */
export async function loadPyodideFrom(url: string, options?: PyodideOptions): Promise<Pyodide> {
  const module = (await import(/* @vite-ignore */ `${url}pyodide.mjs`)) as {
    loadPyodide: (options?: object) => Promise<Pyodide>;
  };
  return module.loadPyodide({ indexURL: url, ...options });
}
