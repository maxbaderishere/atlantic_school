// The lesson mode of the IDE: the open lesson comes from the address (?lesson=<id>), the open step
// lives here and is dropped when the lesson changes. docs/PLAN_lessons_tasks.md, C9.
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";

import type { Session } from "../../core/auth.ts";
import { DEFAULT_CHECKS } from "../../core/lessons/check.ts";
import type { CheckResult, TaskChecks } from "../../core/lessons/check.ts";
import type { Lesson } from "../../core/lessons/format.ts";
import { createSyncedProgressStore } from "../../core/lessons/progress-sync.ts";
import { createLocalProgressStore, EMPTY_PROGRESS, lessonProjectName } from "../../core/lessons/progress.ts";
import type { LessonProgress } from "../../core/lessons/progress.ts";
import { createProgressApi } from "../../core/progress-api.ts";
import type { ProjectSession } from "../../core/shared/project-session.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import { describeProjectError } from "../../components/project-errors.ts";
import { useLocale } from "../../shared/i18n.tsx";
import type { FinishedRun } from "../ide/run-session.ts";

/** The check of a task that is not done: running, or the last result that did not pass. */
export type TaskStatus = "checking" | Exclude<CheckResult, "passed">;

export interface LessonMode {
  lesson: Lesson | null;
  openStepId: string | null;
  openStep: (id: string) => void;
  closeStep: () => void;
  /** Opens a lesson (a new history entry), or free mode for null. */
  chooseLesson: (id: string | null) => void;
  /** Progress of the open lesson (empty in free mode). */
  progress: LessonProgress;
  /** Opens the next hint of a task and saves it. */
  showHint: (stepId: string) => void;
  /** Status of the last check of a task; undefined when there is none. */
  taskStatus: (stepId: string) => TaskStatus | undefined;
  /** Marks a task done by the student (tasks without a check). */
  markDone: (stepId: string) => void;
  /** Progress of any lesson of the user, read from the same storage (for the list of lessons). */
  progressOf: (lessonId: string) => LessonProgress;
  /** Why the project of the open lesson did not open; null when it did. */
  projectError: string | null;
}

export function useLessonMode({
  lessons,
  session,
  lastRun = null,
  running = false,
  checks = DEFAULT_CHECKS,
  projects = null,
  projectsReady = false,
}: {
  lessons?: readonly Lesson[];
  /** Whose progress: kept on this computer and, in the background, on the server. */
  session: Session;
  /** The last finished run of the IDE: each new one checks the open task. */
  lastRun?: FinishedRun | null;
  /** A run is in progress: the task open when it starts is the one its end checks. */
  running?: boolean;
  checks?: TaskChecks;
  /** The project session of the page. A sequence of lessons can share one project. */
  projects?: ProjectSession | null;
  projectsReady?: boolean;
}): LessonMode {
  const { locale, text } = useLocale();
  const [params, setParams] = useSearchParams();
  const id = params.get("lesson");
  const lesson = (id !== null && lessons?.find((candidate) => candidate.id === id)) || null;
  const [openStep, setOpenStep] = useState<{ lessonId: string | null; stepId: string | null }>({
    lessonId: null,
    stepId: null,
  });

  useEffect(() => {
    if (id === null || lesson !== null || lessons === undefined) return;
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete("lesson");
        return next;
      },
      { replace: true },
    );
  }, [id, lesson, lessons, setParams]);

  const lessonId = lesson?.id ?? null;
  // Another lesson or free mode, however it came (the dialog, Back or Forward of the browser):
  // the open step is dropped, so coming back to a lesson shows its list of steps.
  const [shownLessonId, setShownLessonId] = useState(lessonId);
  if (shownLessonId !== lessonId) {
    setShownLessonId(lessonId);
    setOpenStep({ lessonId: null, stepId: null });
  }
  const userId = session.user.id;
  const store = useMemo(
    () => createSyncedProgressStore(createProgressApi(session), createLocalProgressStore(session.user.id)),
    [session],
  );
  // Progress is held here too: the storage may be unavailable. Entries are per user and lesson.
  const [held, setHeld] = useState<{ userId: string; byLesson: Readonly<Record<string, LessonProgress>> }>({
    userId,
    byLesson: {},
  });
  const heldHere = held.userId === userId ? held.byLesson : {};
  // Read from the storage once per lesson and user; later changes are held here, until the server
  // brings something and everything is read again.
  const stored = useMemo(
    () => (lessonId === null ? EMPTY_PROGRESS : store.load(lessonId)),
    // `held` is not read: it is emptied when the storage has to be read again
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, lessonId, held],
  );
  const progress = lessonId === null ? EMPTY_PROGRESS : (heldHere[lessonId] ?? stored);
  const stepId = openStep.lessonId === lessonId ? openStep.stepId : null;

  const [statuses, setStatuses] = useState<Readonly<Record<string, TaskStatus>>>({});
  const heldRef = useRef(held);
  const latest = useRef({ lesson, stepId, userId, checks, store });
  useEffect(() => {
    heldRef.current = held;
    latest.current = { lesson, stepId, userId, checks, store };
  });
  const hasLessons = lessons !== undefined && lessons.length > 0;
  useEffect(() => {
    if (!hasLessons) return;
    const unsubscribe = store.subscribe(() => {
      const updated = { userId, byLesson: {} };
      heldRef.current = updated;
      setHeld(updated);
    });
    const stop = store.start();
    return () => {
      unsubscribe();
      stop();
    };
  }, [store, userId, hasLessons]);
  const handledRun = useRef(lastRun?.count ?? 0);
  // The lesson and step that were open when the run started.
  const startedAt = useRef<{ lessonId: string | null; stepId: string | null } | null>(null);
  useEffect(() => {
    if (running)
      startedAt.current = { lessonId: latest.current.lesson?.id ?? null, stepId: latest.current.stepId };
  }, [running]);

  const saveProgress = (forLessonId: string, change: (current: LessonProgress) => LessonProgress): void => {
    const current = heldRef.current.userId === userId ? heldRef.current.byLesson : {};
    const known = current[forLessonId] ?? store.load(forLessonId);
    const next = change(known);
    if (next === known) return;
    store.save(forLessonId, next);
    const updated = { userId, byLesson: { ...current, [forLessonId]: next } };
    heldRef.current = updated;
    setHeld(updated);
  };
  const setDone = (forLessonId: string, doneStepId: string): void =>
    saveProgress(forLessonId, (current) =>
      current.done.includes(doneStepId) ? current : { ...current, done: [...current.done, doneStepId] },
    );

  const runCount = lastRun?.count ?? 0;
  const runOutcome = lastRun?.outcome;
  const runCommands = lastRun?.commands ?? [];
  useEffect(() => {
    if (runCount <= handledRun.current || runOutcome === undefined) return;
    handledRun.current = runCount;
    const { lesson: shown, stepId: shownId, userId: owner, checks: given, store: owned } = latest.current;
    const started = startedAt.current;
    startedAt.current = null;
    // The task open at "Start" counts, not the one open when the run ends.
    const open = started === null ? shown : started.lessonId === shown?.id ? shown : null;
    const openId = started === null ? shownId : started.stepId;
    const step = open?.steps.find((candidate) => candidate.id === openId);
    if (open === null || step?.kind !== "task" || step.check.type === "none") return;
    const held = heldRef.current;
    const known = held.userId === owner ? held.byLesson[open.id] : undefined;
    if ((known ?? owned.load(open.id)).done.includes(step.id)) return;
    const key = `${open.id}/${step.id}`;
    const type = step.check.type;
    setStatuses((current) => ({ ...current, [key]: "checking" }));
    void (async () => {
      let result: CheckResult;
      try {
        result = await given[type].check(step, { outcome: runOutcome, commands: runCommands });
      } catch {
        result = "failed";
      }
      const now = latest.current;
      const isSame = now.lesson?.id === open.id && now.stepId === step.id && now.userId === owner;
      if (result === "passed") setDone(open.id, step.id);
      setStatuses((current) => {
        const rest = Object.fromEntries(Object.entries(current).filter(([other]) => other !== key));
        return result !== "passed" && isSame ? { ...rest, [key]: result } : rest;
      });
    })();
    // setDone only reads refs and stable setters: a new run is the only trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runCount, runOutcome]);

  // The project of a lesson: entered when the lesson changes, not on every change of the project.
  const [projectError, setProjectError] = useState<{ lessonId: string; error: unknown } | null>(null);
  const entered = useRef<string | null | undefined>(undefined);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const localized = useRef({ locale, text });
  useEffect(() => {
    localized.current = { locale, text };
  });
  // Built here, with the language of now: the error is kept as it came.
  const shownError = (() => {
    if (projectError === null || projectError.lessonId !== lessonId) return null;
    const err = projectError.error;
    const reason = describeProjectError(err, text);
    const message = (err as { message?: unknown } | null)?.message ?? err;
    // An error without a code gets "Project did not open: ..." from describeProjectError: the
    // sentence around it already says that, so only the cause is left.
    const cause = reason === fillIn(text.projectBroken, { error: message }) ? String(message) : reason;
    return fillIn(text.lessonProjectFailed, { error: cause });
  })();
  const language = lessons?.[0]?.language;
  useEffect(() => {
    if (projects === null || !projectsReady || language === undefined) return;
    if (entered.current === lessonId) return;
    const previous = entered.current;
    entered.current = lessonId;
    const { lesson: current, store: owned } = latest.current;
    const run = async (): Promise<void> => {
      if (current === null) {
        if (previous === undefined) return;
        const free = owned.loadFreeProject(language);
        if (free !== null && free.projectId !== null) {
          try {
            await projects.open(free.projectId);
          } catch {
            await projects.newProject();
          }
        } else {
          await projects.newProject();
        }
        owned.saveFreeProject(language, null);
        return;
      }
      // From free mode the open project is always remembered; lesson to lesson and a first load
      // straight into a lesson keep the record.
      if (previous === null || owned.loadFreeProject(language) === null) {
        const open = projects.state().project?.id ?? null;
        owned.saveFreeProject(language, {
          projectId: open !== null && owned.projectIds().includes(open) ? null : open,
        });
      }
      // Only the first lesson owns the project ID, including when a later one opens first.
      const source = lessons?.find((item) => item.id === current.projectLesson) ?? current;
      let wanted = owned.load(source.id).projectId;
      if (wanted === null) {
        // Another computer may have made it already: ask the server before making a second one.
        await owned.firstSync;
        if (entered.current !== current.id) return; // left the lesson while waiting
        wanted = owned.load(source.id).projectId;
      }
      if (wanted !== null && projects.state().project?.id === wanted) return;
      const create = async (): Promise<void> => {
        const taken = (await projects.list()).map((project) => project.name);
        const name = lessonProjectName(source.title[localized.current.locale], taken);
        await projects.createFrom(name, source.starter);
        const made = projects.state().project?.id ?? null;
        saveProgress(source.id, (progressNow) => ({ ...progressNow, projectId: made }));
      };
      if (wanted === null) {
        await create();
        return;
      }
      /** False when the project is deleted. */
      const open = async (id: number): Promise<boolean> => {
        try {
          await projects.open(id);
          return true;
        } catch (err) {
          if ((err as { status?: unknown } | null)?.status === 404) return false;
          throw err;
        }
      };
      if (await open(wanted)) return;
      // Another computer may have made a new one since: this one still remembers the deleted.
      await owned.firstSync;
      if (entered.current !== current.id) return;
      const theirs = owned.serverProject(source.id);
      if (theirs !== null && theirs !== wanted && (await open(theirs))) {
        saveProgress(source.id, (progressNow) => ({ ...progressNow, projectId: theirs }));
      } else await create();
    };
    queue.current = queue.current
      .then(run)
      .then(() => setProjectError(null))
      .catch((err: unknown) => {
        if (current === null) return;
        setProjectError({ lessonId: current.id, error: err });
      });
    // saveProgress only reads refs and stable setters; the lesson and project session trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId, projects, projectsReady, language, lessons]);

  return {
    lesson,
    progress,
    projectError: shownError,
    showHint: (hintStepId) => {
      if (lesson === null) return;
      const step = lesson.steps.find((candidate) => candidate.id === hintStepId);
      if (step?.kind !== "task") return;
      const shown = progress.hints[hintStepId] ?? 0;
      if (shown >= step.hints.ru.length) return;
      saveProgress(lesson.id, (current) => ({
        ...current,
        hints: { ...current.hints, [hintStepId]: (current.hints[hintStepId] ?? 0) + 1 },
      }));
    },
    taskStatus: (statusStepId) => (lessonId === null ? undefined : statuses[`${lessonId}/${statusStepId}`]),
    markDone: (doneStepId) => {
      if (lessonId !== null) setDone(lessonId, doneStepId);
    },
    openStepId: stepId,
    progressOf: (ofLessonId) =>
      (heldRef.current.userId === userId ? heldRef.current.byLesson[ofLessonId] : undefined) ??
      store.load(ofLessonId),
    openStep: (step) => {
      setOpenStep({ lessonId, stepId: step });
      // Opening a theory step is reading it: the step is done.
      if (lessonId !== null && lesson?.steps.find((candidate) => candidate.id === step)?.kind === "theory")
        setDone(lessonId, step);
    },
    closeStep: () => setOpenStep({ lessonId, stepId: null }),
    chooseLesson: (next) => {
      if (next === lessonId) return;
      setOpenStep({ lessonId: null, stepId: null });
      setParams((current) => {
        const params = new URLSearchParams(current);
        if (next === null) params.delete("lesson");
        else params.set("lesson", next);
        return params;
      });
    },
  };
}
