// The Python editor without React, on the fake Monaco and the fake Jedi.

import { afterEach, expect, it, vi } from "vitest";

import { ENTRY_FILE } from "../../../src/core/protocol.ts";
import type { ErrorDetails } from "../../../src/core/protocol.ts";
import { FALLBACK_RULES, readPythonProject } from "../../../src/core/python-project.ts";
import { EDITOR_FONT, createPythonEditor } from "../../../src/features/python/python-editor.ts";
import type { PythonEditor, PythonEditorOptions } from "../../../src/features/python/python-editor.ts";
import type { Monaco } from "../../../src/features/python/monaco-kit.ts";
import { MC_API } from "../../core/ide/mc-api-fixture.ts";
import { fakeLangClient, fakeMonaco } from "./fake-monaco.ts";

const cleanup: (() => void)[] = [];

afterEach(() => {
  cleanup.splice(0).forEach((run) => {
    run();
  });
});

async function opened(options: Partial<PythonEditorOptions> = {}) {
  const monaco = fakeMonaco();
  const jedi = fakeLangClient();
  const container = document.createElement("main");
  document.body.append(container);
  const editor = createPythonEditor({
    locale: "ru",
    loadMonaco: () => Promise.resolve(monaco.asMonaco as unknown as Monaco),
    rules: Promise.resolve(FALLBACK_RULES),
    loadMcApi: () => Promise.resolve(MC_API),
    startLangClient: () => jedi,
    ...options,
  });
  cleanup.push(() => {
    editor.dispose();
    container.remove();
  });
  editor.setContainer(container);
  const onRun = vi.fn();
  await editor.load({ onRun });
  return { monaco, jedi, editor, onRun, container };
}

const projectOf = (files: Record<string, string>) => ({ format: "python", version: 1, files });

it("load opens main.py with the starter program in the school's theme", async () => {
  const { monaco, editor } = await opened();

  expect(monaco.liveModels()).toEqual(["main.py"]);
  expect(monaco.model("main.py")?.getValue()).toContain('mc.player.message("Hello, world!")');
  expect(editor.getSnapshot()).toEqual({
    files: ["main.py"],
    open: "main.py",
    maxFiles: FALLBACK_RULES.max_files,
  });
  expect([...monaco.themes.keys()]).toEqual(expect.arrayContaining(["school-light", "school-dark"]));
  const options = monaco.editors[0]?.options;
  expect(options?.minimap).toEqual({ enabled: false });
  expect(options?.automaticLayout).toBe(true);
  expect(options?.tabSize).toBe(4);
  expect(options?.wordBasedSuggestions).toBe("off");
  expect(options?.theme).toBe("school-light");
  expect(options?.fontFamily).toBe(EDITOR_FONT);
});

it("the project opens with main.py first and the others in order; Start runs the open file", async () => {
  const { editor } = await opened();
  const listener = vi.fn();
  editor.subscribe(listener);
  const files = { "main.py": "import b", "b.py": "", "a.py": "" };

  editor.project.open(projectOf(files));

  expect(editor.getSnapshot()).toEqual({
    files: ["main.py", "a.py", "b.py"],
    open: "main.py",
    maxFiles: FALLBACK_RULES.max_files,
  });
  listener.mockClear();
  editor.openFile("b.py");
  expect(editor.getEntry()).toBe("b.py");
  expect(listener).toHaveBeenCalled();
  expect(editor.getFiles()).toEqual(files);
});

it("save, reset and a project that cannot be read", async () => {
  const { editor } = await opened();
  editor.project.open(projectOf({ "main.py": "x = 1", "b.py": "y = 2" }));

  expect(readPythonProject(editor.project.save())).toEqual(editor.getFiles());
  expect(() => {
    editor.project.open({ format: "mcconstructor" });
  }).toThrow();
  expect(editor.getFiles()).toEqual({ "main.py": "x = 1", "b.py": "y = 2" });

  editor.project.reset();
  expect(Object.keys(editor.getFiles())).toEqual(["main.py"]);
  expect(editor.getFiles()["main.py"]).toContain('mc.player.message("Hello, world!")');
});

it("onChange hears typing and stops after the returned function", async () => {
  const { monaco, editor } = await opened();
  const listener = vi.fn();
  const off = editor.project.onChange(listener);

  monaco.type("x = 1");
  expect(listener).toHaveBeenCalled();

  off();
  listener.mockClear();
  monaco.type("x = 2");
  expect(listener).not.toHaveBeenCalled();
});

it("Jedi gets the files after load and after every edit", async () => {
  const { monaco, jedi } = await opened();
  expect(jedi.files.at(-1)).toEqual({ [ENTRY_FILE]: monaco.model("main.py")?.getValue() });
  expect(jedi.files.at(-1)?.["main.py"]).toContain("Hello, world!");

  monaco.type("x = 1");

  expect(jedi.files.at(-1)).toEqual({ "main.py": "x = 1" });
});

it("Ctrl+Enter runs the program", async () => {
  const { monaco, onRun } = await opened();

  monaco.pressCtrlEnter();

  expect(onRun).toHaveBeenCalledTimes(1);
});

it("dispose closes the editor, the files and Jedi", async () => {
  const { monaco, jedi, editor } = await opened();

  editor.dispose();

  expect(monaco.liveModels()).toEqual([]);
  expect(monaco.editors[0]?.isDisposed()).toBe(true);
  expect(jedi.disposed).toBe(1);
  expect(editor.getSnapshot().files).toEqual([]);
});

it("a dispose while Monaco loads leaves one editor", async () => {
  const monaco = fakeMonaco();
  const gate: { release: (value: Monaco) => void } = { release: () => {} };
  const loading = new Promise<Monaco>((resolve) => {
    gate.release = resolve;
  });
  const container = document.createElement("main");
  document.body.append(container);
  const editor: PythonEditor = createPythonEditor({
    locale: "ru",
    loadMonaco: () => loading,
    rules: Promise.resolve(FALLBACK_RULES),
    loadMcApi: () => Promise.resolve(MC_API),
    startLangClient: () => fakeLangClient(),
  });
  cleanup.push(() => {
    editor.dispose();
    container.remove();
  });
  editor.setContainer(container);

  const first = editor.load({ onRun: vi.fn() });
  editor.dispose();
  const second = editor.load({ onRun: vi.fn() });
  const kit = monaco.asMonaco as unknown as Monaco;
  gate.release(kit);
  await Promise.all([first, second]);

  expect(monaco.editors).toHaveLength(1);
  expect(monaco.liveModels()).toEqual(["main.py"]);
});

it("without an element to fill load fails", async () => {
  const editor = createPythonEditor({
    locale: "ru",
    loadMonaco: () => Promise.resolve(fakeMonaco().asMonaco as unknown as Monaco),
    rules: Promise.resolve(FALLBACK_RULES),
    loadMcApi: () => Promise.resolve(MC_API),
    startLangClient: () => fakeLangClient(),
  });

  await expect(editor.load({ onRun: vi.fn() })).rejects.toThrow("The Python IDE has no element for Monaco");
});

it("a manifest that cannot be loaded leaves the editor working", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  cleanup.push(() => {
    warn.mockRestore();
  });

  const { editor } = await opened({
    loadMcApi: () => Promise.reject(new Error("offline")),
  });

  expect(editor.getSnapshot().files).toEqual(["main.py"]);
  expect(warn).toHaveBeenCalled();
});

it("setLocale before load opens the hints in the new language", async () => {
  const { monaco, editor } = await (async () => {
    const kit = fakeMonaco();
    const container = document.createElement("main");
    document.body.append(container);
    const created = createPythonEditor({
      locale: "ru",
      loadMonaco: () => Promise.resolve(kit.asMonaco as unknown as Monaco),
      rules: Promise.resolve(FALLBACK_RULES),
      loadMcApi: () => Promise.resolve(MC_API),
      startLangClient: () => fakeLangClient(),
    });
    cleanup.push(() => {
      created.dispose();
      container.remove();
    });
    created.setContainer(container);
    created.setLocale("pt-br");
    await created.load({ onRun: vi.fn() });
    return { monaco: kit, editor: created };
  })();

  const place = (await monaco.complete("mc.world.")).find((item) => item.label === "place");

  expect(place?.documentation).toContain("Coloca um bloco no ponto (x, y, z).");
  expect(editor.getEntry()).toBe("main.py");
});

it("dispose removes the hints", async () => {
  const { monaco, editor } = await opened();
  expect(monaco.providers.completion).toHaveLength(1);
  expect(monaco.providers.signature).toHaveLength(1);
  expect(monaco.providers.hover).toHaveLength(1);

  editor.dispose();

  expect(monaco.providers.completion).toEqual([]);
  expect(monaco.providers.signature).toEqual([]);
  expect(monaco.providers.hover).toEqual([]);
});

it("addFile checks the name and opens the new file", async () => {
  const { editor } = await opened();
  const listener = vi.fn();
  editor.project.onChange(listener);

  expect(editor.addFile("house")).toEqual({ name: "house.py" });
  expect(editor.getEntry()).toBe("house.py");
  expect(editor.getSnapshot().files).toEqual(["main.py", "house.py"]);
  expect(editor.addFile("house")).toEqual({ error: "exists" });
  expect(editor.addFile("1x")).toEqual({ error: "bad_name" });

  expect(listener).toHaveBeenCalledTimes(1);
});

it("renameFile keeps the place among the tabs and the text", async () => {
  const { editor } = await opened();
  editor.project.open(projectOf({ "main.py": "", "a.py": "text of a", "b.py": "" }));

  expect(editor.renameFile("a.py", "c")).toEqual({ name: "c.py" });

  expect(editor.getSnapshot().files).toEqual(["main.py", "c.py", "b.py"]);
  expect(editor.getFiles()["c.py"]).toBe("text of a");
  expect(editor.renameFile("main.py", "x")).toEqual({ error: "entry" });
});

it("deleteFile of the open file opens main.py; main.py stays", async () => {
  const { editor } = await opened();
  editor.project.open(projectOf({ "main.py": "", "a.py": "" }));
  editor.openFile("a.py");

  editor.deleteFile("a.py");

  expect(editor.getSnapshot()).toMatchObject({ files: ["main.py"], open: "main.py" });
  editor.deleteFile("main.py");
  expect(editor.getSnapshot().files).toEqual(["main.py"]);
});

const failure = (line: number | null): ErrorDetails => ({
  type: "WrongTypeError",
  message: "bad",
  code: "not_a_number",
  field: "x",
  name: null,
  line,
});

it("explainError explains in the editor's language and keeps the traceback", async () => {
  const { editor } = await opened();
  editor.setLocale("pt-br");
  editor.onRunStart();

  expect(editor.explainError("Traceback…", failure(null))).toEqual({
    message: "Aqui (x) precisa de um número, mas veio outra coisa. Talvez a variável tenha um texto.",
    technical: "Traceback…",
  });
  expect(editor.explainError("boom", null)).toBeNull();
});

it("an error takes the cursor to its line in the file that ran", async () => {
  const { monaco, editor } = await opened();
  editor.project.open(projectOf({ "main.py": "", "a.py": "x\ny\nz" }));
  editor.openFile("a.py");
  editor.onRunStart();
  editor.openFile("main.py");

  editor.explainError("Traceback…", failure(3));

  expect(editor.getSnapshot().open).toBe("a.py");
  expect(monaco.position()).toEqual({ lineNumber: 3, column: 1 });
  expect(monaco.centeredLine()).toBe(3);
});

it("an error without a line, or of a file gone since the run, moves nothing", async () => {
  const { monaco, editor } = await opened();
  editor.project.open(projectOf({ "main.py": "", "a.py": "x\ny\nz" }));
  editor.openFile("a.py");
  editor.onRunStart();
  editor.openFile("main.py");

  editor.explainError("Traceback…", failure(null));

  expect(editor.getSnapshot().open).toBe("main.py");
  expect(monaco.centeredLine()).toBeNull();

  editor.openFile("a.py");
  editor.onRunStart();
  editor.deleteFile("a.py");
  editor.explainError("Traceback…", failure(2));

  expect(editor.getSnapshot().open).toBe("main.py");
  expect(monaco.centeredLine()).toBeNull();
});
