// The content of the panel on the right while a lesson is open: the list of its steps, or one step.
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { VStack } from "@astryxdesign/core/VStack";
import type { JSX } from "react";

import type { Lesson } from "../../core/lessons/format.ts";
import type { LessonProgress } from "../../core/lessons/progress.ts";
import type { TaskStatus } from "./use-lesson-mode.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { LessonStep } from "./LessonStep.tsx";

export interface LessonPanelProps {
  lesson: Lesson;
  openStepId: string | null;
  onOpenStep: (id: string) => void;
  onCloseStep: () => void;
  progress: LessonProgress;
  onShowHint: (stepId: string) => void;
  taskStatus: (stepId: string) => TaskStatus | undefined;
  onMarkDone: (stepId: string) => void;
}

export function LessonPanel({
  lesson,
  openStepId,
  onOpenStep,
  onCloseStep,
  progress,
  onShowHint,
  taskStatus,
  onMarkDone,
}: LessonPanelProps): JSX.Element {
  const { locale, text } = useLocale();
  const step = lesson.steps.find((candidate) => candidate.id === openStepId);
  return (
    <VStack gap={3} padding={4}>
      <Heading level={2}>{lesson.title[locale]}</Heading>
      {step ? (
        <LessonStep
          step={step}
          hintsShown={progress.hints[step.id] ?? 0}
          onBack={onCloseStep}
          onShowHint={() => onShowHint(step.id)}
          isDone={progress.done.includes(step.id)}
          status={taskStatus(step.id)}
          onMarkDone={() => onMarkDone(step.id)}
        />
      ) : (
        <List>
          {lesson.steps.map((item) => (
            <ListItem
              key={item.id}
              label={item.title[locale]}
              description={item.kind === "theory" ? text.stepTheory : text.stepTask}
              onClick={() => onOpenStep(item.id)}
            />
          ))}
        </List>
      )}
    </VStack>
  );
}
