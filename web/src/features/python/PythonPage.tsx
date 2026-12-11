// The Python IDE under React: the IDE around the file tabs and Monaco. Was static/ide.html and main.js.
import { Layout, LayoutContent, LayoutPanel, Stack, StackItem } from "@astryxdesign/core/Layout";
import { useCallback, useEffect, useRef, useState } from "react";
import type { JSX } from "react";

import type { McApi } from "../../core/ide/mc-api.ts";
import { loadMcApi } from "../../core/ide/mc-api.ts";
import type { Session } from "../../core/auth.ts";
import type { ProjectsApi } from "../../core/shared/projects-api.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { Ide } from "../ide/Ide.tsx";
import type { RunnerLike } from "../ide/run-session.ts";
import { DocsPanel } from "./DocsPanel.tsx";
import { FileTabs } from "./FileTabs.tsx";
import { createPythonEditor } from "./python-editor.ts";
import type { PythonEditorOptions } from "./python-editor.ts";

export interface PythonPageProps {
  /** core/runner.ts by default (Ide). */
  runner?: RunnerLike;
  /** The projects API of the session by default (Ide). */
  createApi?: (session: Session) => ProjectsApi;
  /** Tests give fake Monaco, Jedi, rules and manifest; the real ones by default. */
  editorOptions?: Omit<PythonEditorOptions, "locale">;
}

/** localStorage key: "1" while the Documentation panel is open. */
const DOCS_OPEN_KEY = "mcide.docsOpen";
/**
 * The width of the Documentation panel: 360 as planned (the old page had 380), but at most 40% of a
 * narrow window, so the editor keeps the rest, as static/css/ide.css did with min(380px, 40vw).
 * A CSS value on purpose: LayoutPanel takes one, and no token sizes a side panel.
 */
const DOCS_WIDTH = "min(360px, 40vw)";

function readDocsOpen(): boolean {
  try {
    return localStorage.getItem(DOCS_OPEN_KEY) === "1";
  } catch {
    // no storage: closed
    return false;
  }
}

export function PythonPage({ runner, createApi, editorOptions }: PythonPageProps): JSX.Element {
  const { locale, text } = useLocale();
  // One editor per mounting.
  const [editor] = useState(() => createPythonEditor({ locale, ...editorOptions }));
  const [isDocsOpen, setIsDocsOpen] = useState(readDocsOpen);
  const manifest = useRef<Promise<McApi> | null>(null);
  const loadManifest = editorOptions?.loadMcApi ?? loadMcApi;
  // One load of the manifest for the page; a failed one is tried again at the next opening.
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
      // private mode: the panel just does not remember
    }
  };
  useEffect(() => {
    editor.setLocale(locale);
  }, [editor, locale]);
  return (
    <Ide page={editor} titleKey="titleIde" hasConsole runner={runner} createApi={createApi}>
      <Layout
        start={
          isDocsOpen ? (
            <LayoutPanel width={DOCS_WIDTH} label={text.docsTitle} hasDivider>
              <DocsPanel load={loadDocs} onClose={toggleDocs} />
            </LayoutPanel>
          ) : undefined
        }
      >
        <LayoutContent padding={0}>
          <Stack direction="vertical" height="100%">
            <FileTabs editor={editor} isDocsOpen={isDocsOpen} onToggleDocs={toggleDocs} />
            <StackItem size="fill">
              {/* Monaco needs a DOM element to fill; Astryx has no such component. */}
              <main ref={(element) => editor.setContainer(element)} style={{ height: "100%" }} />
            </StackItem>
          </Stack>
        </LayoutContent>
      </Layout>
    </Ide>
  );
}
