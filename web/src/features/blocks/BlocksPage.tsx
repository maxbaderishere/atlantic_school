// McConstructor under React: the editor shell around Blockly. Was static/blocks.html and constructor/main.js.
import { useEffect, useState } from "react";
import type { JSX } from "react";

import type { Session } from "../../core/auth.ts";
import type { PlotApi } from "../../core/shared/plot-api.ts";
import type { ProjectsApi } from "../../core/shared/projects-api.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { Ide } from "../ide/Ide.tsx";
import type { RunnerLike } from "../ide/run-session.ts";
import { lessonsOf } from "../lessons/catalog.ts";
import { BlocklyDialogs } from "./BlocklyDialogs.tsx";
import { createBlocksEditor } from "./blocks-editor.ts";

export interface BlocksPageProps {
  /** core/runner.ts by default (Ide). */
  runner?: RunnerLike;
  /** The projects API of the session by default (Ide). */
  createApi?: (session: Session) => ProjectsApi;
  /** The plot API of the session by default (Ide). */
  createPlotApi?: (session: Session) => PlotApi;
}

export function BlocksPage({ runner, createApi, createPlotApi }: BlocksPageProps): JSX.Element {
  const { locale } = useLocale();
  // One editor per mounting.
  const [editor] = useState(() => createBlocksEditor({ locale }));
  useEffect(() => {
    editor.setLocale(locale);
  }, [editor, locale]);
  return (
    <Ide
      page={editor}
      titleKey="titleBlocks"
      runner={runner}
      createApi={createApi}
      createPlotApi={createPlotApi}
      lessons={lessonsOf("blocks")}
    >
      {/* Blockly needs a DOM element to fill; Astryx has no such component. */}
      <main ref={(element) => editor.setContainer(element)} style={{ height: "100%" }} />
      <BlocklyDialogs />
    </Ide>
  );
}
