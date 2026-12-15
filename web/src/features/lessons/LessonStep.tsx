// One step of a lesson: back navigation, step kind tag, Markdown content, task verification banner,
// and progressive hint cards.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Markdown } from "@astryxdesign/core/Markdown";
import { Section } from "@astryxdesign/core/Section";
import { Text } from "@astryxdesign/core/Text";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import { CheckCircleIcon, LightBulbIcon } from "@heroicons/react/24/outline";
import type { JSX } from "react";

import type { LessonStep as Step } from "../../core/lessons/format.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import { useLocale } from "../../shared/i18n.tsx";
import type { TaskStatus } from "./use-lesson-mode.ts";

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

  const taskBannerStatus = isDone ? "success" : status === "failed" ? "error" : "info";
  const taskLabel = isDone
    ? text.taskDone
    : status === "checking"
      ? text.taskChecking
      : status === "failed"
        ? text.taskFailed
        : text.taskTodo;

  return (
    <VStack gap={4}>
      <HStack justify="between" align="center">
        <Button variant="ghost" size="sm" label={text.back} onClick={onBack} />
        <Token
          label={step.kind === "theory" ? text.stepTheory : text.stepTask}
          size="sm"
          color={step.kind === "theory" ? "blue" : "purple"}
        />
      </HStack>

      <Heading level={3}>{step.title[locale]}</Heading>

      <Markdown headingLevelStart={3} density="compact">
        {step.body[locale]}
      </Markdown>

      {step.kind === "task" ? (
        <>
          <Divider variant="subtle" />
          <VStack gap={3}>
            <Banner
              status={taskBannerStatus}
              title={taskLabel}
              description={!isDone && step.check.type === "run-ok" ? text.taskRunToCheck : undefined}
            />
            {!isDone && step.check.type === "none" ? (
              <Button
                label={text.markDone}
                variant="primary"
                size="sm"
                icon={<Icon icon={CheckCircleIcon} size="xsm" />}
                onClick={onMarkDone}
              />
            ) : null}
          </VStack>
        </>
      ) : null}

      {hints.slice(0, opened).map((hint, index) => (
        <Section key={index} variant="muted" padding={3} dividers={["top", "bottom"]}>
          <VStack gap={1.5}>
            <HStack gap={1.5} align="center">
              <Icon icon={LightBulbIcon} size="xsm" color="warning" />
              <Text type="supporting" weight="semibold">
                {fillIn(text.hintNumber, { n: index + 1 })}
              </Text>
            </HStack>
            <Markdown headingLevelStart={3} density="compact">
              {hint}
            </Markdown>
          </VStack>
        </Section>
      ))}

      {opened < hints.length ? (
        <Button
          label={text.hint}
          variant="secondary"
          size="sm"
          icon={<Icon icon={LightBulbIcon} size="xsm" />}
          onClick={onShowHint}
        />
      ) : null}
    </VStack>
  );
}
