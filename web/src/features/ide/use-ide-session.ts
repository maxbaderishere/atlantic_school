// The state of the IDE, kept in its root (Ide) and handed down to the header, the canvas and the
// loading card. On mount it starts, in this order: the run session (Python worker), then the page
// (`page.load`), and once the editor is loaded the project session (`page.project`). The language
// changes without a reload: texts are read through `getText` at the moment of writing, and the page
// and its runner stay as they are. In StrictMode the start effect runs twice; its cleanup ends the
// worker, the project session and the page's editor (`dispose`).
import { useToast } from "@astryxdesign/core/Toast";
import { useCallback, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";

import { NO_CONSOLE, createConsoleLog } from "../../components/console-log.ts";
import type { ConsoleStore } from "../../components/console-log.ts";
import { authorizedFetch, fetchRunToken } from "../../core/auth.ts";
import type { Session } from "../../core/auth.ts";
import * as coreRunner from "../../core/runner.ts";
import { PlotApiError, createPlotApi } from "../../core/shared/plot-api.ts";
import type { PlotApi } from "../../core/shared/plot-api.ts";
import { createProjectSession } from "../../core/shared/project-session.ts";
import type { ProjectAdapter, ProjectSession, ProjectState } from "../../core/shared/project-session.ts";
import { createProjectsApi } from "../../core/shared/projects-api.ts";
import type { ProjectsApi } from "../../core/shared/projects-api.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import type { UiText } from "../../core/shared/ui-text.ts";
import { useText } from "../../shared/i18n.tsx";
import { useSignedIn } from "../auth/session.tsx";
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

export interface IdeSessionOptions {
  page: EditorPage;
  /** The Python IDE: output goes to the console; otherwise it is dropped. */
  hasConsole: boolean;
  /** core/runner.ts by default. */
  runner?: RunnerLike;
  /** The projects API of the session by default. */
  createApi?: (session: Session) => ProjectsApi;
  /** The plot API of the session by default: "Clear plot" and the check before a run. */
  createPlotApi?: (session: Session) => PlotApi;
}

export interface IdeSession {
  /** Python, the editor and the program, as the header and the loading card show them. */
  run: RunSnapshot;
  /** The IDE cannot be used yet, or cannot be used at all: Python or the editor is not ready. */
  isBlocked: boolean;
  /** The project session once the editor is loaded; null before. */
  projects: ProjectSession | null;
  projectState: ProjectState | null;
  /** The project session has started (the open project is loaded); false before and without projects. */
  projectsReady: boolean;
  consoleLog: ConsoleStore;
  onRun: () => void;
  onStop: () => void;
  /** Answers the question of the program (`run.question`). */
  onAnswer: (text: string) => void;
  /** Stops the program, then clears the plot; rejects with a PlotApiError. */
  resetPlot: () => Promise<void>;
}

const NO_RUN: RunSnapshot = {
  python: { state: "loading" },
  editorReady: false,
  canRun: false,
  checking: false,
  running: false,
  stopDisabled: true,
  question: null,
  lastRun: null,
};
/** Why the program did not start, in the student's words. */
function describeRefusal(reason: unknown, text: UiText): string {
  if (reason instanceof PlotApiError) {
    if (reason.code === "player_not_found") return text.runOffline;
    if (reason.code === "no_plot") return text.plotClearNoPlot;
    if (reason.status === 503) return text.runServerDown;
  }
  const message = (reason as { message?: string } | null | undefined)?.message ?? String(reason);
  return fillIn(text.runCheckFailed, { error: message });
}

const NEVER = (): (() => void) => () => {};

export function useIdeSession({
  page,
  hasConsole,
  runner = coreRunner,
  createApi = (session) => createProjectsApi(authorizedFetch(session)),
  createPlotApi: makePlotApi = (session) => createPlotApi(authorizedFetch(session)),
}: IdeSessionOptions): IdeSession {
  const session = useSignedIn();
  const text = useText();
  const showToast = useToast();
  const textRef = useRef(text);
  useEffect(() => {
    textRef.current = text;
  }, [text]);

  const [consoleLog] = useState(() => createConsoleLog());
  const [run, setRun] = useState<RunSession | null>(null);
  const [projects, setProjects] = useState<ProjectSession | null>(null);
  const [projectState, setProjectState] = useState<ProjectState | null>(null);
  const [projectsReady, setProjectsReady] = useState(false);

  // Reads the latest options, but the effect below runs once per mount: the page, its runner and
  // the session do not change while the page is open. Returns the cleanup.
  const startPage = useEffectEvent((): (() => void) => {
    let active = true;
    let projectSession: ProjectSession | null = null;
    const runSession = createRunSession({
      runner,
      getText: () => textRef.current,
      log: hasConsole ? consoleLog : NO_CONSOLE,
      page,
      checkPlayer: () => makePlotApi(session).checkPlayer(),
      // A toast, not the console: McConstructor has none
      onRefused: (reason) => showToast({ body: describeRefusal(reason, textRef.current), type: "error" }),
    });
    setRun(runSession);
    runSession.start(() => fetchRunToken(authorizedFetch(session)));
    page
      .load({ onRun: () => void runSession.run() })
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
          if (active) setProjectsReady(true);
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

  const subscribe = useCallback((listener: () => void) => (run ? run.subscribe(listener) : NEVER()), [run]);
  const getSnapshot = useCallback(() => (run ? run.getSnapshot() : NO_RUN), [run]);
  const snapshot = useSyncExternalStore(subscribe, getSnapshot);

  return {
    run: snapshot,
    isBlocked: snapshot.python.state !== "ready" || !snapshot.editorReady,
    projects,
    projectState,
    projectsReady,
    consoleLog,
    onRun: () => void run?.run(),
    onStop: () => run?.stop(),
    onAnswer: (answer) => run?.answer(answer),
    // The program stops first: what it sends after the reset would build on the fresh plot
    resetPlot: async () => {
      run?.stop();
      await makePlotApi(session).reset();
    },
  };
}
