// The Python IDE under React: the IDE around the file tabs and Monaco. Was static/ide.html and main.js.
import { Stack, StackItem } from "@astryxdesign/core/Layout";
import { useEffect, useState } from "react";
import type { JSX } from "react";

import type { Session } from "../../core/auth.ts";
import type { ProjectsApi } from "../../core/shared/projects-api.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { Ide } from "../ide/Ide.tsx";
import type { RunnerLike } from "../ide/run-session.ts";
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

export function PythonPage({ runner, createApi, editorOptions }: PythonPageProps): JSX.Element {
  const { locale } = useLocale();
  // One editor per mounting.
  const [editor] = useState(() => createPythonEditor({ locale, ...editorOptions }));
  useEffect(() => {
    editor.setLocale(locale);
  }, [editor, locale]);
  return (
    <Ide page={editor} titleKey="titleIde" hasConsole runner={runner} createApi={createApi}>
      <Stack direction="vertical" height="100%">
        <FileTabs editor={editor} />
        <StackItem size="fill">
          {/* Monaco needs a DOM element to fill; Astryx has no such component. */}
          <main ref={(element) => editor.setContainer(element)} style={{ height: "100%" }} />
        </StackItem>
      </Stack>
    </Ide>
  );
}
