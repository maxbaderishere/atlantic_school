// Monaco of the Python IDE, from npm: the editor's API, all of its features (hints, hover,
// signature help, find…) and Python's colouring; no other language and no other worker. Its
// one worker comes from Vite (?worker): a file of our own origin, so COEP lets it run. Imported
// only by python-editor.ts through import(), so Monaco stays in the lazy chunk of /ide. Was
// loadMonaco() in static/js/editor.js (the AMD build from the CDN).
import "@fontsource-variable/jetbrains-mono";
import * as monaco from "monaco-editor/editor/editor.api.js";
import "monaco-editor/features/register.all.js";
import "monaco-editor/languages/definitions/python/register.js";
import EditorWorker from "monaco-editor/editor/editor.worker.js?worker";

/** The type of the Monaco the IDE uses: the API module, without the other languages. */
export type Monaco = typeof monaco;

self.MonacoEnvironment = { getWorker: () => new EditorWorker() };

export const MONACO: Monaco = monaco;

// The font comes from npm, not a CDN (COEP), and only in the chunk of /ide.
export const EDITOR_FONT = '"JetBrains Mono Variable", ui-monospace, Consolas, "Cascadia Mono", monospace';
