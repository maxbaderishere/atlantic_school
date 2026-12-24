// The Python IDE under React: Documentation drawer on the start edge, FileTabs + Monaco editor canvas.
import { Layout, LayoutContent, LayoutPanel, Stack, StackItem } from "@astryxdesign/core/Layout";
import { useCallback, useEffect, useRef, useState } from "react";
import type { JSX } from "react";

import type { McApi } from "../../core/ide/mc-api.ts";
import { loadMcApi } from "../../core/ide/mc-api.ts";
import type { Session } from "../../core/auth.ts";
import type { PlotApi } from "../../core/shared/plot-api.ts";
import type { ProjectsApi } from "../../core/shared/projects-api.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { useThemeMode } from "../../shared/theme-mode.tsx";
import { Ide } from "../ide/Ide.tsx";
import type { RunnerLike } from "../ide/run-session.ts";
import { ARCHIVED_PYTHON, lessonsOf } from "../lessons/catalog.ts";
import { DocsPanel } from "./DocsPanel.tsx";
import { FileTabs } from "./FileTabs.tsx";
import { createPythonEditor } from "./python-editor.ts";
import type { PythonEditorOptions } from "./python-editor.ts";

export interface PythonPageProps {
  /** core/runner.ts by default (Ide). */
  runner?: RunnerLike;
  /** The projects API of the session by default (Ide). */
  createApi?: (session: Session) => ProjectsApi;
  /** The plot API of the session by default (Ide). */
  createPlotApi?: (session: Session) => PlotApi;
  /** Tests give fake Monaco, Jedi, rules and manifest; the real ones by default. */
  editorOptions?: Omit<PythonEditorOptions, "locale">;
}

/** localStorage key: "1" while the Documentation panel is open. */
const DOCS_OPEN_KEY = "mcide.docsOpen";
const DOCS_WIDTH = "min(380px, 40vw)";

function readDocsOpen(): boolean {
  try {
    return localStorage.getItem(DOCS_OPEN_KEY) === "1";
  } catch {
    return false;
  }
}

export function PythonPage({
  runner,
  createApi,
  createPlotApi,
  editorOptions,
}: PythonPageProps): JSX.Element {
  const { locale, text } = useLocale();
  const { resolvedMode } = useThemeMode();
  const [editor] = useState(() => createPythonEditor({ locale, theme: resolvedMode, ...editorOptions }));
  const [isDocsOpen, setIsDocsOpen] = useState(readDocsOpen);
  const manifest = useRef<Promise<McApi> | null>(null);
  const loadManifest = editorOptions?.loadMcApi ?? loadMcApi;

  const loadDocs = useCallback((): Promise<McApi> => {
    manifest.current ??= loadManifest().catch((error: unknown) => {
      manifest.current = null;
      throw error;
    });
    return manifest.current;
  }, [loadManifest]);

  const toggleDocs = (): void => {
    const next = !isDocsOpen;
    setIsDocsOpen(next);
    try {
      localStorage.setItem(DOCS_OPEN_KEY, next ? "1" : "0");
    } catch {
      // private mode
    }
  };

  useEffect(() => {
    editor.setLocale(locale);
  }, [editor, locale]);

  useEffect(() => {
    editor.setTheme(resolvedMode);
  }, [editor, resolvedMode]);

  return (
    <Ide
      page={editor}
      titleKey="titleIde"
      hasConsole
      runner={runner}
      createApi={createApi}
      createPlotApi={createPlotApi}
      lessons={lessonsOf("python")}
      archivedLessons={ARCHIVED_PYTHON}
    >
      <Layout
        height="fill"
        padding={0}
        start={
          isDocsOpen ? (
            <LayoutPanel width={DOCS_WIDTH} padding={0} label={text.docsTitle} hasDivider>
              <DocsPanel load={loadDocs} onClose={toggleDocs} />
            </LayoutPanel>
          ) : undefined
        }
      >
        <LayoutContent padding={0}>
          <Stack direction="vertical" height="100%">
            <FileTabs editor={editor} isDocsOpen={isDocsOpen} onToggleDocs={toggleDocs} />
            <StackItem size="fill">
              <main ref={(element) => editor.setContainer(element)} style={{ height: "100%" }} />
            </StackItem>
          </Stack>
        </LayoutContent>
      </Layout>
    </Ide>
  );
}
