// One step of a lesson: its title and kind, Markdown content, the check of a task and its hints.
// The way between the steps is LessonPanel's: it stays in place while a long step scrolls.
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
import type { CSSProperties, JSX } from "react";

import type { LessonStep as Step } from "../../core/lessons/format.ts";
import { needText } from "../../core/lessons/need-text.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import { useLocale } from "../../shared/i18n.tsx";
import type { TaskStatus } from "./use-lesson-mode.ts";

// Bigger than the text of the interface: children read it.
const READING = { "--text-body-size": "1rem", "--text-body-leading": "1.6" } as CSSProperties;

export interface LessonStepProps {
  step: Step;
  /** How many hints of the task are open. */
  hintsShown: number;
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
  onShowHint,
  isDone,
  status,
  onMarkDone,
}: LessonStepProps): JSX.Element {
  const { locale, text } = useLocale();
  const hints = step.kind === "task" ? step.hints[locale] : [];
  const opened = Math.min(hintsShown, hints.length);

  const missing = typeof status === "object" ? status.missing : null;
  const isFailed = status === "failed" || missing !== null;
  const taskBannerStatus = isDone ? "success" : isFailed ? "error" : "info";
  const taskDescription =
    isDone || step.kind !== "task" || step.check.type === "none"
      ? undefined
      : missing !== null
        ? needText(missing, locale)
        : text.taskRunToCheck;
  const taskLabel = isDone
    ? text.taskDone
    : status === "checking"
      ? text.taskChecking
      : isFailed
        ? text.taskFailed
        : text.taskTodo;

  return (
    <VStack gap={4}>
      <VStack gap={2} align="start">
        <Token
          label={step.kind === "theory" ? text.stepTheory : text.stepTask}
          size="sm"
          color={step.kind === "theory" ? "blue" : "cyan"}
        />
        <Heading level={3} style={{ fontSize: "1.6rem", lineHeight: 1.2, letterSpacing: "-0.04em" }}>
          {step.title[locale]}
        </Heading>
      </VStack>

      <VStack style={READING}>
        <Markdown headingLevelStart={4}>{step.body[locale]}</Markdown>
      </VStack>

      {step.kind === "task" ? (
        <>
          <Divider variant="subtle" />
          <VStack gap={3}>
            <Banner status={taskBannerStatus} title={taskLabel} description={taskDescription} />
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
          variant="hint"
          size="lg"
          style={{ alignSelf: "flex-start" }}
          icon={<Icon icon={LightBulbIcon} size="md" />}
          onClick={onShowHint}
        />
      ) : null}
    </VStack>
  );
}
