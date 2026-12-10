// The lesson mode of the IDE: the open lesson comes from the address (?lesson=<id>), the open step
// lives here and is dropped when the lesson changes. docs/PLAN_lessons_tasks.md, C9.
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";

import type { Lesson } from "../../core/lessons/format.ts";

export interface LessonMode {
  lesson: Lesson | null;
  openStepId: string | null;
  openStep: (id: string) => void;
  closeStep: () => void;
  /** Opens a lesson (a new history entry), or free mode for null. */
  chooseLesson: (id: string | null) => void;
}

export function useLessonMode({ lessons }: { lessons?: readonly Lesson[] }): LessonMode {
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
  const stepId = openStep.lessonId === lessonId ? openStep.stepId : null;

  return {
    lesson,
    openStepId: stepId,
    openStep: (step) => setOpenStep({ lessonId, stepId: step }),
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
