// The IDE of the editor pages (Python IDE, McConstructor); was EditorShell, and app-shell.js before it.
//
// Under the main header (AppHeader) it has its own: IdeHeader with Start, Stop, "Clear plot" and the
// project. Below it the canvas (`children`) with the console under it, if the page has one, and on
// the right the task card of a lesson (`aside`), if there is one. Until Python and the editor are
// ready the whole IDE is blocked (inert) under a loading card in its middle, IdeLoading; if they
// fail to start, the card says why and offers to reload the page. The state lives here, in
// useIdeSession, and goes down as props.
import { Layout, LayoutContent, LayoutPanel, Stack, StackItem } from "@astryxdesign/core/Layout";
import { Overlay } from "@astryxdesign/core/Overlay";
import { ResizeHandle, useResizable } from "@astryxdesign/core/Resizable";
import { useEffect, useState } from "react";
import type { JSX, ReactNode } from "react";

import { Console } from "../../components/Console.tsx";
import type { Session } from "../../core/auth.ts";
import { DEFAULT_CHECKS } from "../../core/lessons/check.ts";
import type { TaskChecks } from "../../core/lessons/check.ts";
import type { Lesson } from "../../core/lessons/format.ts";
import type { PlotApi } from "../../core/shared/plot-api.ts";
import type { ProjectsApi } from "../../core/shared/projects-api.ts";
import { useText } from "../../shared/i18n.tsx";
import { useSignedIn } from "../auth/session.tsx";
import { LessonPanel } from "../lessons/LessonPanel.tsx";
import { LessonPicker } from "../lessons/LessonPicker.tsx";
import { useLessonMode } from "../lessons/use-lesson-mode.ts";
import { IdeHeader } from "./IdeHeader.tsx";
import { IdeLoading } from "./IdeLoading.tsx";
import type { RunnerLike } from "./run-session.ts";
import { useIdeSession } from "./use-ide-session.ts";
import type { EditorPage } from "./use-ide-session.ts";

// The strip a collapsed lesson panel shrinks to. The region itself would size it to 0 and make it inert.
const COLLAPSED_PANEL_SIZE = 56;

export type { EditorPage } from "./use-ide-session.ts";

export interface IdeProps {
  page: EditorPage;
  /** document.title: the key of the page's title. */
  titleKey: "titleIde" | "titleBlocks";
  /** The Python IDE: output under the editor. */
  hasConsole?: boolean;
  /** The canvas: the page's editor (Blockly or Monaco). */
  children: ReactNode;
  /** The task card of an open lesson, on the right of the canvas; none outside lessons. */
  aside?: ReactNode;
  runner?: RunnerLike;
  createApi?: (session: Session) => ProjectsApi;
  /** The plot API of the session by default: "Clear plot" in IdeHeader and the check before a run. */
  createPlotApi?: (session: Session) => PlotApi;
  /** Reload on the loading card after a failed start; reloads the document by default. */
  reloadPage?: () => void;
  // The lesson mode: docs/PLAN_lessons_tasks.md, C9.
  /** The lessons of this page's language; without them there is no lesson mode. */
  lessons?: readonly Lesson[];
  /** DEFAULT_CHECKS by default; tests give their own. */
  taskChecks?: TaskChecks;
}

export function Ide({
  page,
  titleKey,
  hasConsole = false,
  children,
  aside,
  runner,
  createApi,
  createPlotApi,
  reloadPage = () => location.reload(),
  lessons,
  taskChecks,
}: IdeProps): JSX.Element {
  const text = useText();
  const userId = useSignedIn().user.id;
  const ide = useIdeSession({ page, hasConsole, runner, createApi, createPlotApi });
  const lessonMode = useLessonMode({
    lessons,
    userId,
    lastRun: ide.run.lastRun,
    running: ide.run.running,
    checks: taskChecks ?? DEFAULT_CHECKS,
    projects: ide.projects,
    projectsReady: ide.projectsReady,
  });
  const [isPanelCollapsed, setIsPanelCollapsed] = useState(false);
  // Only the lesson panel has a button to expand it again, so only it collapses.
  const isPanelCollapsible = aside === undefined;
  const bottomPanel = useResizable({
    defaultSize: 240,
    minSize: 80,
    maxSize: Infinity,
    direction: "vertical",
    collapsible: true,
    collapsedSize: 40,
  });
  const asidePanel = useResizable({
    defaultSize: Math.min(396, Math.round(window.innerWidth * 0.3)),
    minSize: 260,
    maxSize: 640,
    direction: "horizontal",
    collapsible: isPanelCollapsible,
    collapsedSize: COLLAPSED_PANEL_SIZE,
    isCollapsed: isPanelCollapsible && isPanelCollapsed,
    onCollapseChange: setIsPanelCollapsed,
  });

  useEffect(() => {
    document.title = text[titleKey];
  }, [text, titleKey]);

  const panel =
    aside ??
    (lessonMode.lesson ? (
      <LessonPanel
        lesson={lessonMode.lesson}
        lessonCount={lessons?.length}
        openStepId={lessonMode.openStepId}
        onOpenStep={lessonMode.openStep}
        onCloseStep={lessonMode.closeStep}
        progress={lessonMode.progress}
        onShowHint={lessonMode.showHint}
        taskStatus={lessonMode.taskStatus}
        onMarkDone={lessonMode.markDone}
        projectError={lessonMode.projectError}
        isCollapsed={asidePanel.isCollapsed}
        onCollapsedChange={setIsPanelCollapsed}
      />
    ) : null);

  return (
    <Overlay
      isOpen={ide.isBlocked}
      scrim={false}
      align="center"
      content={ide.isBlocked ? <IdeLoading python={ide.run.python} onReload={reloadPage} /> : null}
      style={{ height: "100%" }}
    >
      <Layout
        height="fill"
        padding={0}
        inert={ide.isBlocked}
        header={
          <IdeHeader
            projects={ide.projects}
            projectState={ide.projectState}
            run={ide.run}
            onRun={ide.onRun}
            onStop={ide.onStop}
            onResetPlot={ide.resetPlot}
            lessonControl={
              lessons ? (
                <LessonPicker
                  lessons={lessons}
                  openLessonId={lessonMode.lesson?.id ?? null}
                  onChoose={lessonMode.chooseLesson}
                  progressOf={lessonMode.progressOf}
                />
              ) : undefined
            }
          />
        }
        content={
          <LayoutContent padding={0}>
            <Stack direction="vertical" height="100%">
              <StackItem size="fill">{children}</StackItem>
              {hasConsole ? (
                <>
                  <ResizeHandle
                    direction="vertical"
                    hasDivider
                    isReversed
                    isAlwaysVisible={false}
                    resizable={bottomPanel.props}
                    label={text.resizeConsole}
                  />
                  {!bottomPanel.isCollapsed && (
                    <Stack direction="vertical" height={bottomPanel.size}>
                      <Console log={ide.consoleLog} label={text.consoleLabel} />
                    </Stack>
                  )}
                </>
              ) : null}
            </Stack>
          </LayoutContent>
        }
        end={
          panel ? (
            <>
              {asidePanel.isCollapsed ? null : (
                <ResizeHandle
                  direction="horizontal"
                  hasDivider
                  isReversed
                  isAlwaysVisible={false}
                  resizable={asidePanel.props}
                  label={text.resizeTaskPanel}
                />
              )}
              <LayoutPanel
                {...(asidePanel.isCollapsed ? { width: COLLAPSED_PANEL_SIZE } : { resizable: asidePanel })}
                padding={0}
                role="complementary"
                label={text.taskPanel}
              >
                {panel}
              </LayoutPanel>
            </>
          ) : undefined
        }
      />
    </Overlay>
  );
}
