// The lesson mode of the IDE: the open lesson comes from the address (?lesson=<id>), the open step
// lives here and is dropped when the lesson changes. docs/PLAN_lessons_tasks.md, C9.
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";

import { DEFAULT_CHECKS } from "../../core/lessons/check.ts";
import type { TaskChecks } from "../../core/lessons/check.ts";
import type { Lesson } from "../../core/lessons/format.ts";
import { createLocalProgressStore, EMPTY_PROGRESS } from "../../core/lessons/progress.ts";
import type { LessonProgress } from "../../core/lessons/progress.ts";
import type { FinishedRun } from "../ide/run-session.ts";

/** The check of a task that is not done: running, or the last result was a failure. */
export type TaskStatus = "checking" | "failed";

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
}

export function useLessonMode({
  lessons,
  userId,
  lastRun = null,
  running = false,
  checks = DEFAULT_CHECKS,
}: {
  lessons?: readonly Lesson[];
  userId: string;
  /** The last finished run of the IDE: each new one checks the open task. */
  lastRun?: FinishedRun | null;
  /** A run is in progress: the task open when it starts is the one its end checks. */
  running?: boolean;
  checks?: TaskChecks;
}): LessonMode {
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
  const store = useMemo(() => createLocalProgressStore(userId), [userId]);
  // Progress is held here too: the storage may be unavailable. Entries are per user and lesson.
  const [held, setHeld] = useState<{ userId: string; byLesson: Readonly<Record<string, LessonProgress>> }>({
    userId,
    byLesson: {},
  });
  const heldHere = held.userId === userId ? held.byLesson : {};
  // Read from the storage once per lesson and user; later changes are held here.
  const stored = useMemo(
    () => (lessonId === null ? EMPTY_PROGRESS : store.load(lessonId)),
    [store, lessonId],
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
  const handledRun = useRef(lastRun?.count ?? 0);
  // The lesson and step that were open when the run started.
  const startedAt = useRef<{ lessonId: string | null; stepId: string | null } | null>(null);
  useEffect(() => {
    if (running)
      startedAt.current = { lessonId: latest.current.lesson?.id ?? null, stepId: latest.current.stepId };
  }, [running]);

  const saveProgress = (forLessonId: string, change: (current: LessonProgress) => LessonProgress): void => {
    const current = heldRef.current.userId === userId ? heldRef.current.byLesson : {};
    const next = change(current[forLessonId] ?? store.load(forLessonId));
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
      let result: "passed" | "failed";
      try {
        result = await given[type].check(step, { outcome: runOutcome });
      } catch {
        result = "failed";
      }
      const now = latest.current;
      const isSame = now.lesson?.id === open.id && now.stepId === step.id && now.userId === owner;
      if (result === "passed") setDone(open.id, step.id);
      setStatuses((current) => {
        const rest = Object.fromEntries(Object.entries(current).filter(([other]) => other !== key));
        return result === "failed" && isSame ? { ...rest, [key]: "failed" } : rest;
      });
    })();
    // setDone only reads refs and stable setters: a new run is the only trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runCount, runOutcome]);

  return {
    lesson,
    progress,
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
