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
  CheckIcon,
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
import covers from "./covers.webp";
import { LessonStep } from "./LessonStep.tsx";
import type { TaskStatus } from "./use-lesson-mode.ts";

// Row-major atlas. New lessons can be inserted in the catalog without shifting the artwork.
const COVERS = [
  "first-blocks",
  "coordinates-lesson-1",
  "coordinates-lesson-2",
  "coordinates-lesson-3",
  "lantern",
  "beacon",
  "orchestra",
  "festival",
  "scoreboard",
  "path",
  "lamps",
  "bridge",
  "scanner",
  "golden-key",
  "guard",
  "gates",
  "piglet",
  "delivery",
  "rest",
  "tour",
  "adventure",
  "route",
  "choice",
  "premiere",
];

export interface LessonPanelProps {
  lessonCount?: number;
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
  lessonCount,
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
  const index = lesson.steps.findIndex((candidate) => candidate.id === openStepId);
  const step = lesson.steps[index];
  const nextStep = lesson.steps[index + 1];
  const cover = COVERS.indexOf(lesson.id);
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
    <Stack direction="vertical" height="100%" style={{ backgroundColor: "var(--color-background-surface)" }}>
      <Section variant="section" paddingInline={4} paddingBlock={3}>
        <VStack gap={3}>
          <HStack gap={2} align="center" justify="between">
            <HStack gap={3} align="center">
              <Icon icon={BookOpenIcon} size="md" color="accent" />
              <Text weight="semibold">
                {lessonCount
                  ? fillIn(text.lessonNumber, { number: lesson.order, total: lessonCount })
                  : text.lessonButton}
              </Text>
            </HStack>
            <IconButton
              label={text.collapseLesson}
              tooltip={text.collapseLesson}
              icon={<Icon icon={ChevronDoubleRightIcon} size="sm" />}
              variant="ghost"
              size="sm"
              onClick={() => onCollapsedChange(true)}
            />
          </HStack>
          <Heading
            level={2}
            style={{ fontSize: "1.65rem", lineHeight: 1.15, fontWeight: 780, letterSpacing: "-0.04em" }}
          >
            {lesson.title[locale]}
          </Heading>
        </VStack>
      </Section>
      <StackItem size="fill">
        <ScrollableArea key={openStepId} label={lesson.title[locale]} height="100%">
          <VStack gap={4} paddingInline={4} style={{ paddingBottom: "var(--spacing-5)" }}>
            {cover >= 0 && (
              <HStack
                aria-hidden="true"
                style={{
                  width: "100%",
                  aspectRatio: "1.8",
                  backgroundImage: `url(${covers})`,
                  backgroundSize: "400% 600%",
                  backgroundPosition: `${((cover % 4) * 100) / 3}% ${Math.floor(cover / 4) * 20}%`,
                  borderRadius: "var(--radius-container)",
                }}
              />
            )}
            <VStack gap={2}>
              <HStack
                role="progressbar"
                aria-label={fillIn(text.lessonProgress, { title: lesson.title[locale] })}
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={done}
                align="center"
                justify="center"
                paddingInline={3}
              >
                {lesson.steps.map((item, i) => {
                  const passed = progress.done.includes(item.id);
                  const selected = item.id === openStepId;
                  return (
                    <HStack
                      key={item.id}
                      aria-hidden="true"
                      align="center"
                      style={{ flex: i === 0 ? "none" : 1 }}
                    >
                      {i > 0 && (
                        <HStack
                          style={{
                            flex: 1,
                            height: "0.2rem",
                            backgroundColor: progress.done.includes(lesson.steps[i - 1]!.id)
                              ? "var(--color-accent)"
                              : "var(--color-border-emphasized)",
                          }}
                        />
                      )}
                      <HStack
                        justify="center"
                        align="center"
                        style={{
                          width: "1.15rem",
                          height: "1.15rem",
                          borderRadius: "var(--radius-full)",
                          border: "0.2rem solid",
                          borderColor:
                            passed || selected ? "var(--color-accent)" : "var(--color-border-emphasized)",
                          color: "var(--color-on-accent)",
                          backgroundColor: passed ? "var(--color-accent)" : "var(--color-background-surface)",
                        }}
                      >
                        {passed ? (
                          <Icon icon={CheckIcon} size="xsm" />
                        ) : selected ? (
                          <HStack
                            style={{
                              width: "0.45rem",
                              height: "0.45rem",
                              borderRadius: "var(--radius-full)",
                              backgroundColor: "var(--color-accent)",
                            }}
                          />
                        ) : null}
                      </HStack>
                    </HStack>
                  );
                })}
              </HStack>
              <HStack justify="between" align="center">
                <Text type="supporting" color="secondary">
                  {step
                    ? fillIn(text.stepNumber, { number: index + 1, total: lesson.steps.length })
                    : text.lessonStepsTitle}
                </Text>
                <HStack gap={1} align="center">
                  <Icon icon={CheckCircleIcon} size="xsm" color={isComplete ? "accent" : "secondary"} />
                  <Text type="supporting" weight="semibold" color={isComplete ? "accent" : "secondary"}>
                    {fillIn(text.lessonProgressCount, { done, total })}
                  </Text>
                </HStack>
              </HStack>
            </VStack>
            {projectError === null ? null : <Banner status="error" title={projectError} />}
            {isComplete ? <Banner status="success" title={text.lessonComplete} /> : null}

            {step ? (
              <LessonStep
                step={step}
                hintsShown={progress.hints[step.id] ?? 0}
                onBack={onCloseStep}
                onNext={nextStep ? () => onOpenStep(nextStep.id) : undefined}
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
          </VStack>
        </ScrollableArea>
      </StackItem>
    </Stack>
  );
}
