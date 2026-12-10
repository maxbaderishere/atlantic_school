// One step of a lesson: its title and its text in Markdown (the image URLs are set by the core).
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Markdown } from "@astryxdesign/core/Markdown";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { JSX } from "react";

import type { LessonStep as Step } from "../../core/lessons/format.ts";
import type { TaskStatus } from "./use-lesson-mode.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import { useLocale } from "../../shared/i18n.tsx";

export interface LessonStepProps {
  step: Step;
  /** How many hints of the task are open. */
  hintsShown: number;
  onBack: () => void;
  onShowHint: () => void;
  /** The task is done. */
  isDone: boolean;
  /** Running check or last failure of the task. */
  status?: TaskStatus;
  onMarkDone: () => void;
}

export function LessonStep({
  step,
  hintsShown,
  onBack,
  onShowHint,
  isDone,
  status,
  onMarkDone,
}: LessonStepProps): JSX.Element {
  const { locale, text } = useLocale();
  const hints = step.kind === "task" ? step.hints[locale] : [];
  const opened = Math.min(hintsShown, hints.length);
  return (
    <VStack gap={3}>
      <Button variant="ghost" label={text.back} onClick={onBack} />
      <Heading level={3}>{step.title[locale]}</Heading>
      <Markdown headingLevelStart={3} density="compact">
        {step.body[locale]}
      </Markdown>
      {step.kind === "task" ? (
        <VStack gap={1}>
          <Text>
            {isDone
              ? text.taskDone
              : status === "checking"
                ? text.taskChecking
                : status === "failed"
                  ? text.taskFailed
                  : text.taskTodo}
          </Text>
          {!isDone && step.check.type === "run-ok" ? (
            <Text type="supporting">{text.taskRunToCheck}</Text>
          ) : null}
          {!isDone && step.check.type === "none" ? (
            <Button label={text.markDone} onClick={onMarkDone} />
          ) : null}
        </VStack>
      ) : null}
      {hints.slice(0, opened).map((hint, index) => (
        <VStack key={index} gap={1}>
          <Text type="supporting">{fillIn(text.hintNumber, { n: index + 1 })}</Text>
          <Markdown headingLevelStart={3} density="compact">
            {hint}
          </Markdown>
        </VStack>
      ))}
      {opened < hints.length ? <Button label={text.hint} onClick={onShowHint} /> : null}
    </VStack>
  );
}
