// The logic of the Python IDE page (/ide) without React: an EditorPage for the editor shell and a
// ProjectAdapter, around one Monaco editor. Was static/js/editor.js (the editor, the models) and
// the project part of static/js/main.js.
// One Monaco model per file, so each keeps its own undo history; the open file is the one Start runs.
// Monaco comes from npm (monaco-kit.ts) and is imported lazily, so it stays in the chunk of /ide.
// A failed run is explained in the student's language (python-errors.ts), and the cursor goes to the
// line of the error in the file that ran (ErrorDetails.line; the protocol knows no other file).
// The tabs read the files through subscribe/getSnapshot (useSyncExternalStore).
//
// Projects: project.open() replaces the files with a saved project's, project.reset() starts over,
// project.onChange() tells the page about every edit (core/shared/project-session.ts saves them).
import type * as McApiModule from "../../core/ide/mc-api.ts";
import { useMcApi } from "../../core/ide/completion.ts";
import { watchMistakes } from "../../core/ide/diagnostics.ts";
import { registerHints } from "../../core/ide/hints.ts";
import type { LangClient } from "../../core/ide/lang-client.ts";
import { startLangClient as startJedi } from "../../core/ide/lang-client.ts";
import { loadMcApi as loadManifest } from "../../core/ide/mc-api.ts";
import { ENTRY_FILE } from "../../core/protocol.ts";
import type { ErrorDetails } from "../../core/protocol.ts";
import {
  FALLBACK_RULES,
  PYTHON_FORMAT,
  checkFileName,
  loadPythonRules,
  readPythonProject,
  toPythonProject,
} from "../../core/python-project.ts";
import type { FileNameCheck, PythonRules } from "../../core/python-project.ts";
import type { Locale } from "../../core/shared/locale.ts";
import type { ProjectAdapter } from "../../core/shared/project-session.ts";
import type { ResolvedThemeMode } from "../../shared/theme-mode.tsx";
import type { ExplainedError } from "../ide/run-session.ts";
import type { EditorPage } from "../ide/use-ide-session.ts";
import type { Monaco } from "./monaco-kit.ts";
import { explainPythonError } from "./python-errors.ts";

/** The files as the tabs show them: in tab order (main.py first), and the open one. */
export interface FilesState {
  files: readonly string[];
  open: string;
  /** How many files the server allows (the rules), for the name errors. */
  maxFiles: number;
}

export interface PythonEditorOptions {
  /** The language the hints open in; setLocale() changes it. */
  locale: Locale;
  /** The theme the editor opens in, "light" by default; setTheme() changes it. */
  theme?: ResolvedThemeMode;
  /** monaco-kit.ts through import() by default. */
  loadMonaco?: () => Promise<Monaco>;
  /** loadPythonRules() by default, asked once when the editor is made: what file names may be. */
  rules?: Promise<PythonRules>;
  /** loadMcApi by default: what mc offers, for the static hints (useMcApi). */
  loadMcApi?: () => Promise<McApiModule.McApi>;
  /** startLangClient by default: Jedi in its own worker. */
  startLangClient?: () => LangClient;
}

export interface PythonEditor extends EditorPage {
  project: ProjectAdapter;
  /** The open file: Start runs it. */
  getEntry(): string;
  dispose(): void;
  /** Remembers the open file: the worker runs it, and the line of an error is a line of it. */
  onRunStart(): void;
  /**
   * The explanation in the student's language, the traceback below; takes the cursor to the line
   * of the error in the file that ran.
   */
  explainError(error: string, details: ErrorDetails | null): ExplainedError | null;
  /** The element Monaco fills: the page's callback ref. */
  setContainer(element: HTMLElement | null): void;
  /**
   * The language of the hints and the underlines. Before load it is remembered; after load the hints
   * and the underlines are registered again in it (files, models and the open file stay).
   */
  setLocale(locale: Locale): void;
  /** The light or dark colours, as the page's theme. Before load it is remembered. */
  setTheme(theme: ResolvedThemeMode): void;
  /** For useSyncExternalStore: the tabs. */
  subscribe(listener: () => void): () => void;
  getSnapshot(): FilesState;
  /** Shows the file in the editor. */
  openFile(name: string): void;
  /**
   * Makes an empty file from a typed name and opens it.
   * @returns The checked name, or why the name cannot be used (nothing changes then).
   */
  addFile(typed: string): FileNameCheck;
  /**
   * Gives a file a new name in the same place among the tabs; its text stays, its undo history starts over.
   * @returns The checked name, or why the name cannot be used (nothing changes then).
   */
  renameFile(from: string, typed: string): FileNameCheck;
  /** Removes a file; main.py stays. The student's confirmation is asked by the interface. */
  deleteFile(name: string): void;
}

type MonacoModel = ReturnType<Monaco["editor"]["createModel"]>;
type MonacoEditor = ReturnType<Monaco["editor"]["create"]>;

const STARTER_CODE = `# Напиши программу и нажми «Старт» (Ctrl+Enter)
mc.player.message("Hello, world!")
`;

type MonacoTheme = Parameters<Monaco["editor"]["defineTheme"]>[1];

/** The editor's themes: the surfaces and syntax colours of themes/school/schoolTheme.ts. */
// Literal colours, not var(--color-*): Monaco does not understand CSS variables.
const DARK_THEME: MonacoTheme = {
  base: "vs-dark",
  inherit: true,
  rules: [
    { token: "keyword", foreground: "af98ff" }, // amethyst
    { token: "string", foreground: "62c196" }, // emerald
    { token: "number", foreground: "f1a849" }, // gold
    { token: "comment", foreground: "7d8da3", fontStyle: "italic" },
  ],
  colors: {
    "editor.background": "#0d141f",
    "editor.foreground": "#e2e8f0",
    "editorLineNumber.foreground": "#5b6e87",
    "editorLineNumber.activeForeground": "#f1f5f9",
    "editor.lineHighlightBackground": "#16202d",
    "editor.selectionBackground": "#0ea5e944",
    "editorCursor.foreground": "#10b981",
    "editorIndentGuide.background1": "#1e293b",
    "editorWidget.background": "#131b26",
    "editorWidget.border": "#243245",
    "editorSuggestWidget.selectedBackground": "#1b2636",
  },
};
const LIGHT_THEME: MonacoTheme = {
  base: "vs",
  inherit: true,
  rules: [
    { token: "keyword", foreground: "673bc0" }, // amethyst
    { token: "string", foreground: "00704c" }, // emerald
    { token: "number", foreground: "945d00" }, // gold
    { token: "comment", foreground: "64748b", fontStyle: "italic" },
  ],
  colors: {
    "editor.background": "#ffffff",
    "editor.foreground": "#0f172a",
    "editorLineNumber.foreground": "#8fa1b5",
    "editorLineNumber.activeForeground": "#0f172a",
    "editor.lineHighlightBackground": "#f3f6f9",
    "editor.selectionBackground": "#0ea5e933",
    "editorCursor.foreground": "#00704c",
    "editorIndentGuide.background1": "#dbe3ec",
    "editorWidget.background": "#ffffff",
    "editorWidget.border": "#dbe3ec",
    "editorSuggestWidget.selectedBackground": "#e8eef4",
  },
};
const THEMES: Readonly<Record<ResolvedThemeMode, { name: string; data: MonacoTheme }>> = {
  light: { name: "school-light", data: LIGHT_THEME },
  dark: { name: "school-dark", data: DARK_THEME },
};

// The font itself is imported in monaco-kit.ts; the name lives here so this module does not load Monaco.
export const EDITOR_FONT = '"JetBrains Mono Variable", ui-monospace, Consolas, "Cascadia Mono", monospace';

const NO_FILES: FilesState = { files: [], open: ENTRY_FILE, maxFiles: FALLBACK_RULES.max_files };

export function createPythonEditor(options: PythonEditorOptions): PythonEditor {
  const {
    loadMonaco = () => import("./monaco-kit.ts").then((kit) => kit.MONACO),
    loadMcApi = loadManifest,
    startLangClient = startJedi,
  } = options;
  const rulesLoaded = options.rules ?? loadPythonRules();
  // The language of the hints (they are registered again when it changes) and the theme.
  const settings = { locale: options.locale, theme: options.theme ?? "light" };
  let container: HTMLElement | null = null;
  let monaco: Monaco | null = null;
  let editor: MonacoEditor | null = null;
  const models = new Map<string, MonacoModel>();
  // What file names may be; the rules of D1 check typed names against them.
  const loaded: { rules: PythonRules } = { rules: FALLBACK_RULES };
  let jedi: LangClient | null = null;
  const changeListeners = new Set<() => void>();
  const stateListeners = new Set<() => void>();
  let snapshot: FilesState = NO_FILES;
  let generation = 0;
  let hints: { dispose(): void } | null = null;
  let mistakes: { dispose(): void } | null = null;
  // The file Start ran: the line of an error belongs to it.
  let ranFile: string | null = null;

  const hintOptions = (lang: LangClient) => ({
    locale: settings.locale,
    jedi: lang,
    sources: () => [...models.values()].map((model) => model.getValue()),
  });

  const current = (): { monaco: Monaco; editor: MonacoEditor } => {
    if (!monaco || !editor) {
      throw new Error("The Python editor is not loaded");
    }
    return { monaco, editor };
  };

  const getFiles = (): Record<string, string> => {
    const files: Record<string, string> = {};
    for (const [name, model] of models) {
      files[name] = model.getValue();
    }
    return files;
  };

  const getEntry = (): string => {
    const shown = editor?.getModel();
    for (const [name, model] of models) {
      if (model === shown) {
        return name;
      }
    }
    return ENTRY_FILE;
  };

  /** A new snapshot only when the tabs changed, so useSyncExternalStore does not redraw for nothing. */
  const refresh = (): void => {
    const files = [...models.keys()];
    const open = editor ? getEntry() : ENTRY_FILE;
    const maxFiles = loaded.rules.max_files;
    if (
      open === snapshot.open &&
      maxFiles === snapshot.maxFiles &&
      files.length === snapshot.files.length &&
      files.every((name, index) => name === snapshot.files[index])
    ) {
      return;
    }
    snapshot = { files, open, maxFiles };
    [...stateListeners].forEach((listener) => {
      listener();
    });
  };

  const changed = (): void => {
    jedi?.setFiles(getFiles());
    [...changeListeners].forEach((listener) => {
      listener();
    });
  };

  const addModel = (name: string, text: string): void => {
    if (!monaco) {
      throw new Error("The Python editor is not loaded");
    }
    const model = monaco.editor.createModel(text, "python", monaco.Uri.file(name));
    model.onDidChangeContent(changed);
    models.set(name, model);
  };

  const openFile = (name: string): void => {
    const { editor: shown } = current();
    const model = models.get(name);
    if (!model) {
      throw new Error(`There is no file ${name}`);
    }
    shown.setModel(model);
    shown.focus();
    refresh();
  };

  const showLine = (name: string | null, line: number): void => {
    if (!editor || name === null || !models.has(name)) {
      return;
    }
    openFile(name);
    // setModel resets the cursor, so the position comes after it
    editor.setPosition({ lineNumber: line, column: 1 });
    editor.revealLineInCenter(line);
  };

  const openFiles = (files: Record<string, string>): void => {
    current();
    for (const model of models.values()) {
      model.dispose();
    }
    models.clear();
    addModel(ENTRY_FILE, files[ENTRY_FILE] ?? "");
    for (const name of Object.keys(files)
      .filter((name) => name !== ENTRY_FILE)
      .sort()) {
      addModel(name, files[name] ?? "");
    }
    openFile(ENTRY_FILE);
    jedi?.setFiles(getFiles());
  };

  const project: ProjectAdapter = {
    language: PYTHON_FORMAT,
    save: () => {
      current();
      return toPythonProject(getFiles());
    },
    open(data) {
      current();
      openFiles(readPythonProject(data));
    },
    reset() {
      openFiles({ [ENTRY_FILE]: STARTER_CODE });
    },
    onChange(listener) {
      changeListeners.add(listener);
      return () => {
        changeListeners.delete(listener);
      };
    },
  };

  const addFile = (typed: string): FileNameCheck => {
    current();
    const check = checkFileName(typed, [...models.keys()], loaded.rules, null);
    if ("error" in check) {
      return check;
    }
    addModel(check.name, "");
    openFile(check.name);
    changed();
    return check;
  };

  const renameFile = (from: string, typed: string): FileNameCheck => {
    const { editor: shown } = current();
    const check = checkFileName(typed, [...models.keys()], loaded.rules, from);
    if ("error" in check || check.name === from) {
      return check;
    }
    const old = models.get(from);
    if (!old) {
      throw new Error(`There is no file ${from}`);
    }
    const wasOpen = shown.getModel() === old;
    // The model is replaced (Monaco names a model by its URI), so its undo history starts over.
    const entries = [...models];
    models.clear();
    for (const [name, model] of entries) {
      if (name === from) {
        addModel(check.name, model.getValue());
      } else {
        models.set(name, model);
      }
    }
    if (wasOpen) {
      const renamed = models.get(check.name);
      if (renamed) {
        shown.setModel(renamed);
      }
    }
    old.dispose();
    refresh();
    changed();
    return check;
  };

  const deleteFile = (name: string): void => {
    const { editor: shown } = current();
    const model = models.get(name);
    if (name === ENTRY_FILE || !model) {
      return;
    }
    models.delete(name);
    const entry = models.get(ENTRY_FILE);
    if (shown.getModel() === model && entry) {
      shown.setModel(entry);
    }
    model.dispose();
    refresh();
    changed();
  };

  return {
    project,

    async load({ onRun }) {
      const mine = ++generation;
      // What mc offers comes from the server; without it Jedi still knows mc
      const manifest = loadMcApi().then(useMcApi, (error: unknown) => {
        console.warn("IDE hints without the mc manifest:", error);
      });
      const [loadedMonaco, rules] = await Promise.all([loadMonaco(), rulesLoaded, manifest]);
      if (mine !== generation) {
        return; // disposed meanwhile: a newer load opens the editor
      }
      if (!container) {
        throw new Error("The Python IDE has no element for Monaco");
      }
      monaco = loadedMonaco;
      loaded.rules = rules;
      // Jedi loads in its own worker in the background; until then the hints are the static ones
      jedi = startLangClient();
      addModel(ENTRY_FILE, STARTER_CODE);
      for (const { name, data } of Object.values(THEMES)) {
        monaco.editor.defineTheme(name, data);
      }
      editor = monaco.editor.create(container, {
        model: models.get(ENTRY_FILE) ?? null,
        theme: THEMES[settings.theme].name,
        fontFamily: EDITOR_FONT,
        fontSize: 16,
        lineHeight: 26,
        padding: { top: 16, bottom: 16 },
        lineNumbersMinChars: 4,
        minimap: { enabled: false },
        automaticLayout: true, // follows the container when the window is resized
        scrollBeyondLastLine: false,
        tabSize: 4,
        insertSpaces: true,
        // Words of every file come from core/ide/hints.ts; Monaco's own would repeat them
        wordBasedSuggestions: "off",
        quickSuggestions: { other: true, comments: false, strings: true }, // strings: mode="replace"
      });
      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, onRun);
      editor.onDidChangeModel(refresh);
      hints = registerHints(monaco, hintOptions(jedi));
      jedi.setFiles(getFiles());
      mistakes = watchMistakes(monaco, editor, { jedi, locale: settings.locale });
      refresh();
    },

    getFiles,
    getEntry,

    onRunStart() {
      ranFile = editor ? getEntry() : null;
    },

    explainError(error, details) {
      if (details === null) {
        return null;
      }
      const message = explainPythonError(details, settings.locale);
      if (details.line !== null) {
        showLine(ranFile, details.line);
      }
      return { message, technical: error };
    },

    dispose() {
      generation++;
      ranFile = null;
      hints?.dispose();
      mistakes?.dispose();
      hints = null;
      mistakes = null;
      const shown = editor;
      editor = null;
      shown?.dispose();
      for (const model of models.values()) {
        model.dispose();
      }
      models.clear();
      jedi?.dispose();
      jedi = null;
      monaco = null;
      snapshot = NO_FILES;
      [...stateListeners].forEach((listener) => {
        listener();
      });
    },

    setContainer(element) {
      container = element;
    },

    setLocale(next) {
      if (next === settings.locale) {
        return;
      }
      settings.locale = next;
      if (!monaco || !editor || !jedi) {
        return;
      }
      // The language of the hints is set when they are registered, so they are registered again
      hints?.dispose();
      mistakes?.dispose();
      hints = registerHints(monaco, hintOptions(jedi));
      mistakes = watchMistakes(monaco, editor, { jedi, locale: next });
    },

    setTheme(next) {
      settings.theme = next;
      monaco?.editor.setTheme(THEMES[next].name);
    },

    subscribe(listener) {
      stateListeners.add(listener);
      return () => {
        stateListeners.delete(listener);
      };
    },

    getSnapshot: () => snapshot,

    openFile,
    addFile,
    renameFile,
    deleteFile,
  };
}
