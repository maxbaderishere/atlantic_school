// Lesson sidebar on the right of the IDE: progress header, step list with theory/task icons,
// and single-step view inside a ScrollableArea.
import { Banner } from "@astryxdesign/core/Banner";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Stack, StackItem } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { ScrollableArea } from "@astryxdesign/core/ScrollableArea";
import { Section } from "@astryxdesign/core/Section";
import { Text } from "@astryxdesign/core/Text";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import {
  BookOpenIcon,
  CheckCircleIcon,
  ChevronDoubleLeftIcon,
  ChevronDoubleRightIcon,
  SparklesIcon,
} from "@heroicons/react/24/outline";
import type { JSX } from "react";

import type { Lesson } from "../../core/lessons/format.ts";
import { lessonProgress } from "../../core/lessons/progress.ts";
import type { LessonProgress } from "../../core/lessons/progress.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { LessonStep } from "./LessonStep.tsx";
import type { TaskStatus } from "./use-lesson-mode.ts";

export interface LessonPanelProps {
  lesson: Lesson;
  openStepId: string | null;
  onOpenStep: (id: string) => void;
  onCloseStep: () => void;
  progress: LessonProgress;
  onShowHint: (stepId: string) => void;
  taskStatus: (stepId: string) => TaskStatus | undefined;
  onMarkDone: (stepId: string) => void;
  /** Why the project of the lesson did not open. */
  projectError?: string | null;
  isCollapsed: boolean;
  onCollapsedChange: (isCollapsed: boolean) => void;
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
  projectError = null,
  isCollapsed,
  onCollapsedChange,
}: LessonPanelProps): JSX.Element {
  const { locale, text } = useLocale();
  const step = lesson.steps.find((candidate) => candidate.id === openStepId);
  const { done, total, isComplete } = lessonProgress(lesson, progress);
  const bar = (
    <ProgressBar
      label={fillIn(text.lessonProgress, { title: lesson.title[locale] })}
      isLabelHidden
      variant={isComplete ? "success" : "accent"}
      value={done}
      max={total}
    />
  );

  if (isCollapsed) {
    return (
      <VStack gap={3} padding={2} align="center">
        <IconButton
          label={text.expandLesson}
          tooltip={lesson.title[locale]}
          variant="secondary"
          size="sm"
          icon={<Icon icon={ChevronDoubleLeftIcon} size="sm" />}
          onClick={() => onCollapsedChange(false)}
        />
        {bar}
      </VStack>
    );
  }

  return (
    <Stack direction="vertical" height="100%">
      <Section variant="section" padding={4} dividers={["bottom"]}>
        <VStack gap={3}>
          <HStack gap={2} align="center" justify="between">
            <Heading level={2}>{lesson.title[locale]}</Heading>
            <IconButton
              label={text.collapseLesson}
              tooltip={text.collapseLesson}
              icon={<Icon icon={ChevronDoubleRightIcon} size="sm" />}
              variant="ghost"
              size="sm"
              onClick={() => onCollapsedChange(true)}
            />
          </HStack>
          <VStack gap={1.5}>
            <HStack justify="between" align="center">
              <Text type="supporting" color="secondary">
                {text.lessonStepsTitle}
              </Text>
              <Text type="supporting" weight="semibold" color={isComplete ? "accent" : "secondary"}>
                {fillIn(text.lessonProgressCount, { done, total })}
              </Text>
            </HStack>
            {bar}
          </VStack>
          {projectError === null ? null : <Banner status="error" title={projectError} />}
          {isComplete ? <Banner status="success" title={text.lessonComplete} /> : null}
        </VStack>
      </Section>

      <StackItem size="fill">
        <ScrollableArea label={lesson.title[locale]} height="100%" padding={4}>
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
            <VStack gap={2}>
              <List>
                {lesson.steps.map((item) => {
                  const itemDone = progress.done.includes(item.id);
                  return (
                    <ListItem
                      key={item.id}
                      label={item.title[locale]}
                      startContent={
                        <Icon
                          icon={item.kind === "theory" ? BookOpenIcon : SparklesIcon}
                          color={itemDone ? "success" : "secondary"}
                          size="sm"
                        />
                      }
                      description={
                        <Token
                          label={item.kind === "theory" ? text.stepTheory : text.stepTask}
                          size="sm"
                          color={item.kind === "theory" ? "blue" : "purple"}
                        />
                      }
                      endContent={
                        itemDone ? (
                          <Icon icon={CheckCircleIcon} color="success" label={text.stepDone} />
                        ) : undefined
                      }
                      onClick={() => onOpenStep(item.id)}
                    />
                  );
                })}
              </List>
              <Divider variant="subtle" />
            </VStack>
          )}
        </ScrollableArea>
      </StackItem>
    </Stack>
  );
}
