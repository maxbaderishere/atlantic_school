// The IDE of the editor pages (Python IDE, McConstructor); was EditorShell, and app-shell.js before it.
//
// Sheets floating on the page, under the main header (AppHeader): the command bar (IdeHeader) with
// Start, Stop, "Clear plot" and the project; the canvas (`children`) with the console under it, if the
// page has one; and on the right the open lesson or the page's own `aside`. The lesson hides
// completely (LessonToggle in the bar), the canvas then takes its place; on a narrow window it lies
// over the canvas. Until Python and the editor are
// ready the whole IDE is blocked (inert) under a loading card in its middle, IdeLoading; if they
// fail to start, the card says why and offers to reload the page. The state lives here, in
// useIdeSession, and goes down as props.
import { Layout, LayoutContent, LayoutPanel, Stack, StackItem } from "@astryxdesign/core/Layout";
import { Overlay } from "@astryxdesign/core/Overlay";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { ResizeHandle, useResizable } from "@astryxdesign/core/Resizable";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, JSX, ReactNode } from "react";

import { Console } from "../../components/Console.tsx";
import type { Session } from "../../core/auth.ts";
import { DEFAULT_CHECKS } from "../../core/lessons/check.ts";
import type { TaskChecks } from "../../core/lessons/check.ts";
import type { Lesson } from "../../core/lessons/format.ts";
import type { PlotApi } from "../../core/shared/plot-api.ts";
import type { ProjectsApi } from "../../core/shared/projects-api.ts";
import { useText } from "../../shared/i18n.tsx";
import { EDGE, FRAME } from "../app/AppLayout.tsx";
import { useSignedIn } from "../auth/session.tsx";
import { LessonPanel } from "../lessons/LessonPanel.tsx";
import { LessonPicker } from "../lessons/LessonPicker.tsx";
import { LessonToggle } from "../lessons/LessonToggle.tsx";
import { useLessonMode } from "../lessons/use-lesson-mode.ts";
import { IdeHeader } from "./IdeHeader.tsx";
import { IdeLoading } from "./IdeLoading.tsx";
import type { RunnerLike } from "./run-session.ts";
import { useIdeSession } from "./use-ide-session.ts";
import type { EditorPage } from "./use-ide-session.ts";

const SHEET: CSSProperties = {
  overflow: "hidden",
  backgroundColor: "var(--color-background-surface)",
  border: "thin solid var(--color-border)",
  borderRadius: "var(--radius-container)",
};
/** The lesson of a narrow window: over the canvas, not beside it. */
const OVER_CANVAS: CSSProperties = {
  position: "absolute",
  insetBlock: 0,
  insetInlineEnd: 0,
  zIndex: 100, // above Blockly's toolbox and flyout
  boxShadow: "var(--shadow-high)",
};

export type { EditorPage } from "./use-ide-session.ts";

export interface IdeProps {
  page: EditorPage;
  /** document.title: the key of the page's title. */
  titleKey: "titleIde" | "titleBlocks";
  /** Output of the program under the canvas. */
  hasConsole?: boolean;
  /** The console starts open; true by default. */
  isConsoleOpenAtStart?: boolean;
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
  /** Old bookmarks still open, but these lessons are absent from the picker. */
  archivedLessons?: readonly Lesson[];
  /** DEFAULT_CHECKS by default; tests give their own. */
  taskChecks?: TaskChecks;
}

export function Ide({
  page,
  titleKey,
  hasConsole = false,
  isConsoleOpenAtStart = true,
  children,
  aside,
  runner,
  createApi,
  createPlotApi,
  reloadPage = () => location.reload(),
  lessons,
  archivedLessons,
  taskChecks,
}: IdeProps): JSX.Element {
  const text = useText();
  const session = useSignedIn();
  const ide = useIdeSession({ page, hasConsole, runner, createApi, createPlotApi });
  const lessonMode = useLessonMode({
    lessons: archivedLessons && lessons ? [...lessons, ...archivedLessons] : lessons,
    session,
    lastRun: ide.run.lastRun,
    running: ide.run.running,
    checks: taskChecks ?? DEFAULT_CHECKS,
    projects: ide.projects,
    projectsReady: ide.projectsReady,
  });
  const narrow = useMediaQuery("(max-width: 53rem)");
  // Hiding applies only to this visit. Back and Forward can change lessons without using the picker.
  const lessonId = lessonMode.lesson?.id ?? null;
  const [hiddenLessonId, setHiddenLessonId] = useState<string | null>(null);
  if (hiddenLessonId !== null && hiddenLessonId !== lessonId) setHiddenLessonId(null);
  const isLessonHidden = lessonId !== null && hiddenLessonId === lessonId;
  const setIsLessonHidden = (hidden: boolean): void => setHiddenLessonId(hidden ? lessonId : null);
  const [isConsoleOpen, setIsConsoleOpen] = useState(isConsoleOpenAtStart);
  // A question opens a closed console: the program waits for an answer that has no other place
  const isAsked = ide.run.question !== null;
  const [wasAsked, setWasAsked] = useState(false);
  if (isAsked !== wasAsked) {
    setWasAsked(isAsked);
    if (isAsked) {
      setIsConsoleOpen(true);
      // On phones the lesson covers the focused answer field.
      if (narrow) setIsLessonHidden(true);
    }
  }
  const consoleSize = useResizable({
    defaultSize: 200,
    minSize: 96,
    maxSize: Infinity,
    direction: "vertical",
    collapsible: true,
    collapsedSize: 0,
    isCollapsed: !isConsoleOpen,
    onCollapseChange: (isCollapsed) => setIsConsoleOpen(!isCollapsed),
  });
  // Only a lesson has a button to show it again, so only it collapses.
  const isPanelCollapsible = aside === undefined;
  const asidePanel = useResizable({
    defaultSize: Math.min(396, Math.round(window.innerWidth * 0.3)),
    minSize: 260,
    maxSize: 640,
    direction: "horizontal",
    collapsible: isPanelCollapsible,
    collapsedSize: 0,
    isCollapsed: isPanelCollapsible && isLessonHidden,
    onCollapseChange: setIsLessonHidden,
  });

  // The button that hid the lesson goes away with it: the focus moves to the one that shows it again
  const lessonToggle = useRef<HTMLButtonElement>(null);
  const hideLesson = (): void => {
    setIsLessonHidden(true);
    lessonToggle.current?.focus();
  };

  useEffect(() => {
    document.title = text[titleKey];
  }, [text, titleKey]);

  const panel =
    aside ??
    (lessonMode.lesson && !isLessonHidden ? (
      <LessonPanel
        lesson={lessonMode.lesson}
        lessonCount={lessons?.includes(lessonMode.lesson) ? lessons.length : undefined}
        openStepId={lessonMode.openStepId}
        onOpenStep={lessonMode.openStep}
        onCloseStep={lessonMode.closeStep}
        progress={lessonMode.progress}
        onShowHint={lessonMode.showHint}
        taskStatus={lessonMode.taskStatus}
        onMarkDone={lessonMode.markDone}
        projectError={lessonMode.projectError}
        onHide={hideLesson}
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
        style={{ padding: `${FRAME} ${EDGE}`, boxSizing: "border-box" }}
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
                <>
                  <LessonPicker
                    lessons={lessons}
                    openLessonId={lessonMode.lesson?.id ?? null}
                    onChoose={(id) => {
                      setIsLessonHidden(false);
                      lessonMode.chooseLesson(id);
                    }}
                    progressOf={lessonMode.progressOf}
                  />
                  {lessonMode.lesson && aside === undefined ? (
                    <LessonToggle
                      ref={lessonToggle}
                      lesson={lessonMode.lesson}
                      progress={lessonMode.progress}
                      isOpen={!isLessonHidden}
                      onToggle={() => setIsLessonHidden(!isLessonHidden)}
                    />
                  ) : null}
                </>
              ) : undefined
            }
          />
        }
        content={
          <LayoutContent padding={0}>
            <Stack direction="vertical" height="100%" style={{ position: "relative" }}>
              <Stack direction="vertical" height="100%" style={SHEET}>
                <StackItem size="fill">{children}</StackItem>
                {hasConsole ? (
                  <>
                    {isConsoleOpen ? (
                      <ResizeHandle
                        direction="vertical"
                        hasDivider
                        isReversed
                        isAlwaysVisible={false}
                        resizable={consoleSize.props}
                        label={text.resizeConsole}
                      />
                    ) : null}
                    <Stack direction="vertical" height={isConsoleOpen ? consoleSize.size : undefined}>
                      <Console
                        log={ide.consoleLog}
                        label={text.consoleLabel}
                        isOpen={isConsoleOpen}
                        question={ide.run.question}
                        onAnswer={ide.onAnswer}
                        onToggle={() => setIsConsoleOpen(!isConsoleOpen)}
                      />
                    </Stack>
                  </>
                ) : null}
              </Stack>
              {panel && narrow ? (
                <Stack
                  direction="vertical"
                  role="complementary"
                  aria-label={text.taskPanel}
                  width="min(22rem, 95%)"
                  style={{ ...SHEET, ...OVER_CANVAS }}
                >
                  {panel}
                </Stack>
              ) : null}
            </Stack>
          </LayoutContent>
        }
        end={
          panel && !narrow ? (
            <>
              <ResizeHandle
                direction="horizontal"
                isReversed
                isAlwaysVisible={false}
                resizable={asidePanel.props}
                label={text.resizeTaskPanel}
              />
              <LayoutPanel
                resizable={asidePanel}
                padding={0}
                role="complementary"
                label={text.taskPanel}
                style={{ ...SHEET, marginInlineStart: FRAME }}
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
