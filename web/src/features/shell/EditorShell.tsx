// The frame of the editor pages (Python IDE, McConstructor) under React; was app-shell.js.
//
// Top bar: the school, the project, Start/Stop with the Python dot, the account menu. Below the
// editor (`children`) goes the console, if the page has one. On mount it starts, in this order:
// the run session (Python worker), then the page (`page.load`), and once the editor is loaded the
// project session (`page.project`). The language changes without a reload: texts are read through
// `getText` at the moment of writing, and the page and its runner stay as they are.
// In StrictMode the start effect runs twice; its cleanup ends the worker, the project session and
// the page's editor (`dispose`).
import { HStack } from "@astryxdesign/core/HStack";
import { Layout, LayoutContent, Stack, StackItem } from "@astryxdesign/core/Layout";
import { ResizeHandle, useResizable } from "@astryxdesign/core/Resizable";
import { TopNav, TopNavHeading } from "@astryxdesign/core/TopNav";
import { useCallback, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import type { JSX, ReactNode } from "react";

import { AccountMenu } from "../../components/AccountMenu.tsx";
import { Console } from "../../components/Console.tsx";
import { NO_CONSOLE, createConsoleLog } from "../../components/console-log.ts";
import { ProjectPanel } from "../../components/ProjectPanel.tsx";
import { PythonStatus } from "../../components/PythonStatus.tsx";
import { ResetPlotButton } from "../../components/ResetPlotButton.tsx";
import { RunButton } from "../../components/RunButton.tsx";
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
import { AppLink } from "../../shared/app-link.tsx";
import { useSession, useSignedIn } from "../auth/session.tsx";
import { createRunSession, statusTooltip } from "./run-session.ts";
import type { RunPage, RunSession, RunSnapshot, RunnerLike } from "./run-session.ts";

export interface EditorPage extends RunPage {
  /** Loads the editor; `onRun` is for its Ctrl+Enter. */
  load(actions: { onRun: () => void }): Promise<void>;
  /** The adapter of the editor for saving projects. */
  project?: ProjectAdapter;
  /** Ends the editor: the page leaves, or StrictMode starts it again. A load still running must not open it afterwards. */
  dispose?(): void;
}

export interface EditorShellProps {
  page: EditorPage;
  /** document.title: the key of the page's title. */
  titleKey: "titleIde" | "titleBlocks";
  /** The Python IDE: output under the editor. */
  hasConsole?: boolean;
  /** McConstructor: the Python dot next to Start. */
  hasPythonStatus?: boolean;
  /** The page's editor. */
  children: ReactNode;
  runner?: RunnerLike;
  createApi?: (session: Session) => ProjectsApi;
  /** The plot API of the session by default: "Clear plot" in the top bar. */
  createPlotApi?: (session: Session) => PlotApi;
}

const NO_RUN: RunSnapshot = {
  python: { state: "loading" },
  canRun: false,
  running: false,
  stopDisabled: true,
};
const NEVER = (): (() => void) => () => {};

export function EditorShell({
  page,
  titleKey,
  hasConsole = false,
  hasPythonStatus = false,
  children,
  runner = coreRunner,
  createApi = (session) => createProjectsApi(authorizedFetch(session)),
  createPlotApi: makePlotApi = (session) => createPlotApi(authorizedFetch(session)),
}: EditorShellProps): JSX.Element {
  const session = useSignedIn();
  const { signOut } = useSession();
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
      header={
        <TopNav
          heading={<TopNavHeading heading="Atlantic School" headingHref="/" as={AppLink} />}
          startContent={<ProjectPanel session={projects} state={projectState} />}
          centerContent={
            <>
              <RunButton
                canRun={snapshot.canRun}
                preparing={snapshot.python.state === "loading"}
                running={snapshot.running}
                stopDisabled={snapshot.stopDisabled}
                onRun={() => run?.run()}
                onStop={() => run?.stop()}
              />
              {hasPythonStatus ? (
                <PythonStatus state={snapshot.python.state} tooltip={statusTooltip(snapshot.python, text)} />
              ) : null}
            </>
          }
          endContent={
            <HStack gap={2} align="center">
              <ResetPlotButton onReset={resetPlot} />
              <AccountMenu user={session.user} onSignOut={() => void signOut()} />
            </HStack>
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
                    <Console log={consoleLog} label={text.consoleLabel} />
                  </Stack>
                )}
              </>
            ) : null}
          </Stack>
        </LayoutContent>
      }
    />
  );
}
