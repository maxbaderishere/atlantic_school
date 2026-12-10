// The IDE of the editor pages (Python IDE, McConstructor); was EditorShell, and app-shell.js before it.
//
// Under the main header (AppHeader) it has its own: IdeHeader with the project, Start/Stop and
// "Clear plot". Below it the canvas (`children`) with the console under it, if the page has one,
// and on the right the task card of a lesson (`aside`), if there is one. On mount it starts, in
// this order: the run session (Python worker), then the page (`page.load`), and once the editor is
// loaded the project session (`page.project`). The language changes without a reload: texts are
// read through `getText` at the moment of writing, and the page and its runner stay as they are.
// In StrictMode the start effect runs twice; its cleanup ends the worker, the project session and
// the page's editor (`dispose`).
import { Layout, LayoutContent, LayoutPanel, Stack, StackItem } from "@astryxdesign/core/Layout";
import { ResizeHandle, useResizable } from "@astryxdesign/core/Resizable";
import { useCallback, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import type { JSX, ReactNode } from "react";

import { Console } from "../../components/Console.tsx";
import { NO_CONSOLE, createConsoleLog } from "../../components/console-log.ts";
import { authorizedFetch } from "../../core/auth.ts";
import type { Session } from "../../core/auth.ts";
import * as coreRunner from "../../core/runner.ts";
import { createProjectSession } from "../../core/shared/project-session.ts";
import type { ProjectAdapter, ProjectSession, ProjectState } from "../../core/shared/project-session.ts";
import { createPlotApi } from "../../core/shared/plot-api.ts";
import type { PlotApi } from "../../core/shared/plot-api.ts";
import { createProjectsApi } from "../../core/shared/projects-api.ts";
import type { ProjectsApi } from "../../core/shared/projects-api.ts";
import { useText } from "../../shared/i18n.tsx";
import { useSignedIn } from "../auth/session.tsx";
import { IdeHeader } from "./IdeHeader.tsx";
import { createRunSession } from "./run-session.ts";
import type { RunPage, RunSession, RunSnapshot, RunnerLike } from "./run-session.ts";

export interface EditorPage extends RunPage {
  /** Loads the editor; `onRun` is for its Ctrl+Enter. */
  load(actions: { onRun: () => void }): Promise<void>;
  /** The adapter of the editor for saving projects. */
  project?: ProjectAdapter;
  /** Ends the editor: the page leaves, or StrictMode starts it again. A load still running must not open it afterwards. */
  dispose?(): void;
}

export interface IdeProps {
  page: EditorPage;
  /** document.title: the key of the page's title. */
  titleKey: "titleIde" | "titleBlocks";
  /** The Python IDE: output under the editor. */
  hasConsole?: boolean;
  /** McConstructor: the Python dot next to Start. */
  hasPythonStatus?: boolean;
  /** The canvas: the page's editor (Blockly or Monaco). */
  children: ReactNode;
  /** The task card of an open lesson, on the right of the canvas; none outside lessons. */
  aside?: ReactNode;
  runner?: RunnerLike;
  createApi?: (session: Session) => ProjectsApi;
  /** The plot API of the session by default: "Clear plot" in IdeHeader. */
  createPlotApi?: (session: Session) => PlotApi;
}

const NO_RUN: RunSnapshot = {
  python: { state: "loading" },
  canRun: false,
  running: false,
  stopDisabled: true,
};
const NEVER = (): (() => void) => () => {};

export function Ide({
  page,
  titleKey,
  hasConsole = false,
  hasPythonStatus = false,
  children,
  aside,
  runner = coreRunner,
  createApi = (session) => createProjectsApi(authorizedFetch(session)),
  createPlotApi: makePlotApi = (session) => createPlotApi(authorizedFetch(session)),
}: IdeProps): JSX.Element {
  const session = useSignedIn();
  const text = useText();
  const textRef = useRef(text);

  const [consoleLog] = useState(() => createConsoleLog());
  const [run, setRun] = useState<RunSession | null>(null);
  const [projects, setProjects] = useState<ProjectSession | null>(null);
  const [projectState, setProjectState] = useState<ProjectState | null>(null);
  const bottomPanel = useResizable({
    defaultSize: 240,
    minSize: 80,
    maxSize: Infinity,
    direction: "vertical",
    collapsible: true,
    collapsedSize: 40,
  });
  const asidePanel = useResizable({
    defaultSize: 360,
    minSize: 260,
    maxSize: 640,
    direction: "horizontal",
  });

  useEffect(() => {
    textRef.current = text;
    document.title = text[titleKey];
  }, [text, titleKey]);

  // Reads the latest props, but the effect below runs once per mount: the page, its runner and
  // the session do not change while the page is open. Returns the cleanup.
  const startPage = useEffectEvent((): (() => void) => {
    let active = true;
    let projectSession: ProjectSession | null = null;
    const runSession = createRunSession({
      runner,
      getText: () => textRef.current,
      log: hasConsole ? consoleLog : NO_CONSOLE,
      page,
    });
    setRun(runSession);
    runSession.start(session.accessToken);
    page
      .load({ onRun: () => runSession.run() })
      .then(async () => {
        if (!active) return;
        runSession.editorLoaded();
        if (page.project) {
          projectSession = createProjectSession({
            adapter: page.project,
            api: createApi(session),
            userId: session.user.id,
            onState: (state) => {
              if (active) setProjectState(state);
            },
          });
          setProjects(projectSession);
          await projectSession.start();
        }
      })
      .catch((err: unknown) => {
        if (active) runSession.editorFailed(err);
      });
    return () => {
      active = false;
      projectSession?.dispose();
      runSession.dispose();
      page.dispose?.();
    };
  });

  useEffect(() => startPage(), []);

  // The program stops first: what it sends after the reset would build on the fresh plot
  const resetPlot = async (): Promise<void> => {
    run?.stop();
    await makePlotApi(session).reset();
  };

  const subscribe = useCallback((listener: () => void) => (run ? run.subscribe(listener) : NEVER()), [run]);
  const getSnapshot = useCallback(() => (run ? run.getSnapshot() : NO_RUN), [run]);
  const snapshot = useSyncExternalStore(subscribe, getSnapshot);

  return (
    <Layout
      height="fill"
      padding={0}
      header={
        <IdeHeader
          projects={projects}
          projectState={projectState}
          run={snapshot}
          hasPythonStatus={hasPythonStatus}
          onRun={() => run?.run()}
          onStop={() => run?.stop()}
          onResetPlot={resetPlot}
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
                    <Console log={consoleLog} label={text.consoleLabel} />
                  </Stack>
                )}
              </>
            ) : null}
          </Stack>
        </LayoutContent>
      }
      end={
        aside ? (
          <>
            <ResizeHandle
              direction="horizontal"
              hasDivider
              isReversed
              isAlwaysVisible={false}
              resizable={asidePanel.props}
              label={text.resizeTaskPanel}
            />
            <LayoutPanel resizable={asidePanel} role="complementary" label={text.taskPanel}>
              {aside}
            </LayoutPanel>
          </>
        ) : undefined
      }
    />
  );
}
