// McConstructor under React: the editor shell around Blockly. Was static/blocks.html and constructor/main.js.
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { ArrowUturnLeftIcon, ArrowUturnRightIcon, MinusIcon, PlusIcon } from "@heroicons/react/24/outline";
import type { WorkspaceSvg } from "blockly";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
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
  const { locale, text } = useLocale();
  // One editor per mounting.
  const [workspace, setWorkspace] = useState<WorkspaceSvg | null>(null);
  const [editor] = useState(() => createBlocksEditor({ locale, onWorkspace: setWorkspace }));
  useEffect(() => {
    editor.setLocale(locale);
  }, [editor, locale]);
  return (
    <Ide
      page={editor}
      titleKey="titleBlocks"
      hasConsole
      isConsoleOpenAtStart={false}
      runner={runner}
      createApi={createApi}
      createPlotApi={createPlotApi}
      lessons={lessonsOf("blocks")}
    >
      <VStack height="100%" style={{ position: "relative" }}>
        {/* Blockly needs a DOM element to fill; Astryx has no such component. */}
        <main
          ref={(element) => editor.setContainer(element)}
          style={{ height: "100%", ...{ "--mc-toolbox-title": JSON.stringify(text.toolboxTitle) } }}
        />
        {workspace && <WorkspaceControls workspace={workspace} />}
      </VStack>
      <BlocklyDialogs />
    </Ide>
  );
}

function WorkspaceControls({ workspace }: { workspace: WorkspaceSvg }): JSX.Element {
  const { text } = useLocale();
  const subscribe = useCallback(
    (notify: () => void) => {
      workspace.addChangeListener(notify);
      return () => workspace.removeChangeListener(notify);
    },
    [workspace],
  );
  const scale = useSyncExternalStore(subscribe, () => workspace.getScale());
  const sidebar = useSyncExternalStore(subscribe, () => workspace.getToolbox()?.getWidth() ?? 0);
  return (
    <HStack
      gap={3}
      justify="between"
      align="center"
      style={{
        position: "absolute",
        bottom: "var(--spacing-5)",
        left: sidebar,
        right: "6rem",
        flexWrap: "wrap",
        paddingInlineStart: "var(--spacing-4)",
        pointerEvents: "none",
      }}
    >
      <HStack
        style={{
          pointerEvents: "auto",
          backgroundColor: "var(--color-background-surface)",
          border: "thin solid var(--color-border)",
          borderRadius: "var(--radius-element)",
        }}
      >
        <IconButton
          label={text.undo}
          tooltip={text.undo}
          icon={<Icon icon={ArrowUturnLeftIcon} />}
          variant="ghost"
          onClick={() => workspace.undo(false)}
        />
        <IconButton
          label={text.redo}
          tooltip={text.redo}
          icon={<Icon icon={ArrowUturnRightIcon} />}
          variant="ghost"
          onClick={() => workspace.undo(true)}
        />
      </HStack>
      <HStack
        align="center"
        style={{
          pointerEvents: "auto",
          backgroundColor: "var(--color-background-surface)",
          border: "thin solid var(--color-border)",
          borderRadius: "var(--radius-element)",
        }}
      >
        <IconButton
          label={text.zoomOut}
          tooltip={text.zoomOut}
          icon={<Icon icon={MinusIcon} />}
          variant="ghost"
          onClick={() => workspace.zoomCenter(-1)}
        />
        <Button
          label={Math.round(scale * 100) + "%"}
          tooltip={text.resetZoom}
          variant="ghost"
          onClick={() => {
            workspace.setScale(1);
            workspace.scrollCenter();
          }}
        />
        <IconButton
          label={text.zoomIn}
          tooltip={text.zoomIn}
          icon={<Icon icon={PlusIcon} />}
          variant="ghost"
          onClick={() => workspace.zoomCenter(1)}
        />
      </HStack>
    </HStack>
  );
}
