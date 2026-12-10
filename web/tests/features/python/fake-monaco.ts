// A fake Monaco and a fake Jedi client for the tests of the Python IDE page.
// Why: the real Monaco does not work in jsdom, so the page takes Monaco through a parameter
// (`loadMonaco`) and its tests hand it this fake instead.
// What it can: enough for python-editor.ts and for the real registerHints and watchMistakes:
// models (one per uri, edits fire listeners), an editor with a Ctrl+Enter command, themes,
// markers, the completion / signature / hover providers and a way to ask for completions,
// the cursor and bringing a line to the middle.

import type { LangClient } from "../../../src/core/ide/lang-client.ts";

interface Position {
  lineNumber: number;
  column: number;
}

interface Range {
  startLineNumber: number;
  startColumn: number;
  endLineNumber: number;
  endColumn: number;
}

interface Word {
  word: string;
  startColumn: number;
  endColumn: number;
}

export interface FakeModel {
  uri: { path: string };
  language: string;
  getValue(): string;
  setValue(text: string): void;
  onDidChangeContent(listener: () => void): { dispose(): void };
  getWordUntilPosition(position: Position): Word;
  getWordAtPosition(position: Position): Word | null;
  getValueInRange(range: Range): string;
  isDisposed(): boolean;
  dispose(): void;
}

/** What `onDidChangeModel` hands over, as in `editor.api.d.ts`. */
export interface ModelChange {
  oldModelUrl: { path: string } | null;
  newModelUrl: { path: string } | null;
}

export interface FakeEditor {
  container: HTMLElement;
  options: Record<string, unknown>;
  getModel(): FakeModel | null;
  setModel(model: FakeModel | null): void;
  getPosition(): Position | null;
  setPosition(position: Position): void;
  revealLineInCenter(lineNumber: number): void;
  lastCentered(): number | null;
  onDidChangeModelContent(listener: () => void): { dispose(): void };
  onDidChangeModel(listener: (event: ModelChange) => void): { dispose(): void };
  addCommand(keybinding: number, handler: () => void): null;
  focus(): void;
  isDisposed(): boolean;
  dispose(): void;
}

interface Marker {
  message: string;
  severity: number;
  startLineNumber: number;
}

const CTRL_CMD = 2048;
const ENTER = 3;
const WORD = /[A-Za-z0-9_]+/g;

/** A set of listeners with the `{ dispose }` Monaco hands back. */
function listeners<E = void>() {
  const all = new Set<(event: E) => void>();
  return {
    add(listener: (event: E) => void): { dispose(): void } {
      all.add(listener);
      return { dispose: () => void all.delete(listener) };
    },
    fire(event: E): void {
      [...all].forEach((listener) => listener(event));
    },
    clear(): void {
      all.clear();
    },
  };
}

function makeModel(value: string, language: string, path: string, onDispose: () => void): FakeModel {
  let text = value;
  let disposed = false;
  const changes = listeners();
  const lineAt = (lineNumber: number): string => text.split("\n")[lineNumber - 1] ?? "";
  const wordsOf = (lineNumber: number): Word[] =>
    [...lineAt(lineNumber).matchAll(WORD)].map((match) => ({
      word: match[0],
      startColumn: match.index + 1,
      endColumn: match.index + 1 + match[0].length,
    }));
  const model: FakeModel & { fireChange(): void } = {
    uri: { path },
    language,
    getValue: () => text,
    setValue(next) {
      text = next;
      changes.fire();
    },
    fireChange: () => changes.fire(),
    onDidChangeContent: (listener) => changes.add(listener),
    getWordUntilPosition({ lineNumber, column }) {
      const found = wordsOf(lineNumber).find((word) => word.startColumn < column && column <= word.endColumn);
      return found
        ? {
            word: found.word.slice(0, column - found.startColumn),
            startColumn: found.startColumn,
            endColumn: column,
          }
        : { word: "", startColumn: column, endColumn: column };
    },
    getWordAtPosition({ lineNumber, column }) {
      return (
        wordsOf(lineNumber).find((word) => word.startColumn <= column && column <= word.endColumn) ?? null
      );
    },
    getValueInRange(range) {
      const lines = text.split("\n").slice(range.startLineNumber - 1, range.endLineNumber);
      if (lines.length === 0) {
        return "";
      }
      lines[lines.length - 1] = (lines[lines.length - 1] ?? "").slice(0, range.endColumn - 1);
      lines[0] = (lines[0] ?? "").slice(range.startColumn - 1);
      return lines.join("\n");
    },
    isDisposed: () => disposed,
    dispose() {
      disposed = true;
      onDispose();
    },
  };
  return model;
}

type Provider = Record<string, (...args: never[]) => unknown>;

/** A fake Monaco and what the test can see of it. */
export function fakeMonaco() {
  const models = new Map<string, FakeModel>();
  const order: string[] = [];
  const editors: FakeEditor[] = [];
  const themes = new Map<string, unknown>();
  const markersByPath = new Map<string, Marker[]>();
  const providers = { completion: [] as unknown[], signature: [] as unknown[], hover: [] as unknown[] };
  const commands = new Map<FakeEditor, Map<number, () => void>>();
  let counter = 0;

  const nameOf = (path: string): string => path.replace(/^\//, "");

  const register = (kind: keyof typeof providers) => (_language: string, provider: Provider) => {
    providers[kind].push(provider);
    return {
      dispose() {
        providers[kind] = providers[kind].filter((one) => one !== provider);
      },
    };
  };

  const createModel = (value: string, language: string, uri: { path: string }): FakeModel => {
    if (models.get(uri.path)) {
      throw new Error(`A model already exists for ${uri.path}`);
    }
    const model = makeModel(value, language, uri.path, () => {
      if (models.get(uri.path) === model) {
        models.delete(uri.path);
      }
      // Like the real editor: a disposed model is taken off every editor that shows it.
      editors
        .filter((shown) => !shown.isDisposed() && shown.getModel() === model)
        .forEach((shown) => shown.setModel(null));
    });
    models.set(uri.path, model);
    order.push(uri.path);
    return model;
  };

  const create = (container: HTMLElement, options: Record<string, unknown>): FakeEditor => {
    let model = (options.model as FakeModel | undefined) ?? null;
    let disposed = false;
    const contentListeners = listeners();
    const modelListeners = listeners<ModelChange>();
    let unsubscribe: { dispose(): void } | null = null;
    const watch = () => {
      unsubscribe?.dispose();
      unsubscribe = model ? model.onDidChangeContent(() => contentListeners.fire()) : null;
    };
    watch();
    const START: Position = { lineNumber: 1, column: 1 };
    let position: Position | null = model ? { ...START } : null;
    let centered: number | null = null;
    if (typeof options.theme === "string") {
      themes.set("current", options.theme);
    }
    const editor: FakeEditor = {
      container,
      options,
      getModel: () => model,
      setModel(next) {
        const previous = model;
        model = next;
        watch();
        position = next ? { ...START } : null;
        modelListeners.fire({
          oldModelUrl: previous ? { path: previous.uri.path } : null,
          newModelUrl: next ? { path: next.uri.path } : null,
        });
      },
      getPosition: () => (position ? { ...position } : null),
      setPosition(next) {
        position = { ...next };
      },
      revealLineInCenter(lineNumber) {
        centered = lineNumber;
      },
      lastCentered: () => centered,
      onDidChangeModelContent: (listener) => contentListeners.add(listener),
      onDidChangeModel: (listener) => modelListeners.add(listener),
      addCommand(keybinding, handler) {
        const own = commands.get(editor) ?? new Map<number, () => void>();
        own.set(keybinding, handler);
        commands.set(editor, own);
        return null;
      },
      focus() {},
      isDisposed: () => disposed,
      dispose() {
        disposed = true;
        unsubscribe?.dispose();
        unsubscribe = null;
        // Like the real editor: a disposed one lets go of its model quietly, with no event.
        model = null;
        modelListeners.clear();
      },
    };
    editors.push(editor);
    return editor;
  };

  const monaco = {
    Uri: { file: (name: string) => ({ path: `/${name}` }) },
    KeyMod: { CtrlCmd: CTRL_CMD },
    KeyCode: { Enter: ENTER },
    MarkerSeverity: { Error: 8, Warning: 4 },
    editor: {
      create,
      createModel,
      defineTheme: (name: string, theme: unknown) => void themes.set(name, theme),
      setTheme: (name: string) => void themes.set("current", name),
      setModelMarkers(model: FakeModel, owner: string, markers: Marker[]) {
        if (owner === "mcide-check") {
          markersByPath.set(model.uri.path, markers);
        }
      },
    },
    languages: {
      CompletionItemKind: {
        Function: 1,
        Class: 2,
        Field: 3,
        Method: 4,
        Variable: 5,
        Keyword: 6,
        Snippet: 7,
        EnumMember: 8,
        Module: 9,
      },
      CompletionItemInsertTextRule: { InsertAsSnippet: 4 },
      registerCompletionItemProvider: register("completion"),
      registerSignatureHelpProvider: register("signature"),
      registerHoverProvider: register("hover"),
    },
  };

  return {
    /** The fake as the Monaco type the real modules take. */
    asMonaco: monaco as unknown as typeof import("monaco-editor"),
    /** The live model of the file, or undefined when there is none or it is disposed. */
    model: (name: string): FakeModel | undefined => {
      const model = models.get(`/${name}`);
      return model && !model.isDisposed() ? model : undefined;
    },
    /** Names of the models not yet disposed, in the order they were created. */
    liveModels: (): string[] => order.filter((path) => models.get(path)).map(nameOf),
    /** Every editor made by `editor.create`, in order. */
    editors,
    /** Types the text into the model of the last editor: it replaces the content and fires the listeners. */
    type(text: string): void {
      editors.at(-1)?.getModel()?.setValue(text);
    },
    /** Runs the command the last editor bound to Ctrl+Enter. */
    pressCtrlEnter(): void {
      const editor = editors.at(-1);
      commands.get(editor as FakeEditor)?.get(CTRL_CMD | ENTER)?.();
    },
    /** The cursor of the last editor. */
    position(): Position | null {
      return editors.at(-1)?.getPosition() ?? null;
    },
    /** The last line the last editor brought to the middle (revealLineInCenter), or null. */
    centeredLine(): number | null {
      return editors.at(-1)?.lastCentered() ?? null;
    },
    /** Defined themes by name; the key "current" holds the name from `setTheme` or `options.theme` of `editor.create`. */
    themes,
    /** Markers the mcide-check owner put on the file. */
    markers: (name: string): Marker[] => markersByPath.get(`/${name}`) ?? [],
    /** Asks the registered completion provider at the end of the text (a temporary model). */
    async complete(text: string): Promise<{ label: string; documentation?: string }[]> {
      if (providers.completion.length === 0) {
        return [];
      }
      if (providers.completion.length > 1) {
        throw new Error("More than one completion provider is registered: an old one was not disposed");
      }
      const provider = providers.completion[0] as {
        provideCompletionItems(
          model: FakeModel,
          position: Position,
          context: object,
          token: { isCancellationRequested: boolean },
        ): Promise<{ suggestions: { label: string; documentation?: string | { value: string } }[] }>;
      };
      const lines = text.split("\n");
      const model = makeModel(text, "python", `/__complete_${counter++}.py`, () => {});
      const { suggestions } = await provider.provideCompletionItems(
        model,
        { lineNumber: lines.length, column: (lines.at(-1) ?? "").length + 1 },
        {},
        { isCancellationRequested: false },
      );
      return suggestions.map((item) => ({
        label: item.label,
        documentation:
          typeof item.documentation === "string" ? item.documentation : item.documentation?.value,
      }));
    },
    /** Registered completion, signature and hover providers. */
    get providers() {
      return providers;
    },
  };
}

/** Jedi's client that answers what the test says. Not ready by default. */
export function fakeLangClient(
  options: { ready?: boolean; answers?: Record<string, unknown> } = {},
): LangClient & {
  files: Record<string, string>[];
  asked: { method: string; args: object }[];
  disposed: number;
  answers: Map<string, unknown>;
  becomeReady(): void;
} {
  let ready = options.ready ?? false;
  let settle: (value: boolean) => void = () => {};
  const readiness = new Promise<boolean>((resolve) => {
    settle = resolve;
  });
  if (ready) {
    settle(true);
  }
  const client = {
    files: [] as Record<string, string>[],
    asked: [] as { method: string; args: object }[],
    disposed: 0,
    answers: new Map<string, unknown>(Object.entries(options.answers ?? {})),
    becomeReady() {
      ready = true;
      settle(true);
    },
    isReady: () => ready,
    whenReady: () => readiness,
    setFiles(files: Record<string, string>) {
      client.files.push(files);
    },
    ask(method: string, args: object): Promise<unknown> {
      client.asked.push({ method, args });
      return Promise.resolve(ready ? (client.answers.get(method) ?? null) : null);
    },
    dispose() {
      client.disposed += 1;
      settle(false);
    },
  };
  return client;
}
