// The lesson header and navigation stay in place while a long task or list scrolls.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Stack, StackItem } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { ScrollableArea } from "@astryxdesign/core/ScrollableArea";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BookOpenIcon,
  CheckCircleIcon,
  CheckIcon,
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
  /** Hides the panel; the toolbar shows it again. */
  onHide: () => void;
}

const inset = "clamp(var(--spacing-3), 7cqi, var(--spacing-6))";

function StepNavigation({
  lesson,
  openStepId,
  progress,
  onOpenStep,
}: Pick<LessonPanelProps, "lesson" | "openStepId" | "progress" | "onOpenStep">): JSX.Element {
  const { locale, text } = useLocale();
  const { done, total } = lessonProgress(lesson, progress);
  // Keep seven steps on a single line even at the narrowest resizable width.
  const size = `clamp(var(--spacing-6), calc(100% / ${total} - var(--spacing-1)), var(--spacing-8))`;

  return (
    <HStack justify="between" align="center" style={{ position: "relative" }}>
      {/* Interactive controls must be siblings of the progressbar, whose children are presentational. */}
      <HStack
        role="progressbar"
        aria-label={fillIn(text.lessonProgress, { title: lesson.title[locale] })}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        style={{
          position: "absolute",
          insetInline: "var(--spacing-3)",
          height: "calc(var(--spacing-1) / 2)",
          backgroundColor: "var(--color-border)",
        }}
      />
      {lesson.steps.map((item, i) => {
        const passed = progress.done.includes(item.id);
        const selected = item.id === openStepId;
        const number = fillIn(text.stepNumber, { number: i + 1, total });
        const title = `${number} · ${item.title[locale]}${passed ? ` · ${text.stepDone}` : ""}`;
        return (
          <Button
            key={item.id}
            label={title}
            tooltip={title}
            variant="ghost"
            aria-current={selected ? "step" : undefined}
            onClick={() => onOpenStep(item.id)}
            style={{
              width: size,
              height: "auto",
              aspectRatio: "1",
              padding: 0,
              borderRadius: "var(--radius-full)",
              border: selected || passed ? "none" : "thin solid var(--color-border)",
              color: selected
                ? "var(--color-on-accent)"
                : passed
                  ? "var(--color-text-accent)"
                  : "var(--color-text-secondary)",
              backgroundColor: selected
                ? "var(--color-accent)"
                : passed
                  ? "var(--color-accent-muted)"
                  : "var(--color-background-surface)",
              boxShadow: selected ? "0 0 0 var(--spacing-1) var(--color-accent-muted)" : undefined,
            }}
          >
            {passed ? <Icon icon={CheckIcon} size="sm" /> : i + 1}
          </Button>
        );
      })}
    </HStack>
  );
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
  onHide,
}: LessonPanelProps): JSX.Element {
  const { locale, text } = useLocale();
  const index = lesson.steps.findIndex((candidate) => candidate.id === openStepId);
  const step = lesson.steps[index];
  const nextStep = lesson.steps[index + 1];
  const cover = COVERS.indexOf(lesson.id);
  const { done, total, isComplete } = lessonProgress(lesson, progress);

  return (
    <Stack direction="vertical" height="100%" style={{ containerType: "inline-size" }}>
      <VStack gap={4} style={{ padding: inset, paddingTop: "var(--spacing-5)" }}>
        <HStack gap={2} align="center" justify="between">
          {step ? (
            <Heading
              level={2}
              style={{
                color: "var(--color-text-accent)",
                fontSize: "var(--font-size-base)",
                fontWeight: 600,
              }}
            >
              {text.lessonButton} {lesson.order} · {lesson.title[locale]}
            </Heading>
          ) : (
            <VStack gap={1}>
              <Text weight="semibold" style={{ color: "var(--color-text-accent)" }}>
                {lessonCount
                  ? fillIn(text.lessonNumber, { number: lesson.order, total: lessonCount })
                  : text.lessonButton}
              </Text>
              <Heading level={2}>{lesson.title[locale]}</Heading>
            </VStack>
          )}
          <IconButton
            label={text.collapseLesson}
            tooltip={text.collapseLesson}
            icon={<Icon icon={ChevronDoubleRightIcon} size="sm" />}
            variant="ghost"
            size="sm"
            onClick={onHide}
          />
        </HStack>
        <StepNavigation lesson={lesson} openStepId={openStepId} progress={progress} onOpenStep={onOpenStep} />
      </VStack>
      <StackItem size="fill">
        <ScrollableArea key={openStepId} label={lesson.title[locale]} height="100%">
          <VStack gap={4} style={{ paddingInline: inset, paddingBottom: "var(--spacing-5)" }}>
            {projectError === null ? null : <Banner status="error" title={projectError} />}
            {isComplete ? <Banner status="success" title={text.lessonComplete} /> : null}
            {step ? (
              <LessonStep
                step={step}
                hintsShown={progress.hints[step.id] ?? 0}
                onShowHint={() => onShowHint(step.id)}
                isDone={progress.done.includes(step.id)}
                status={taskStatus(step.id)}
                onMarkDone={() => onMarkDone(step.id)}
              />
            ) : (
              <>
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
                <HStack justify="between" align="center">
                  <Text weight="semibold">{text.lessonStepsTitle}</Text>
                  <Text color="secondary">{fillIn(text.lessonProgressCount, { done, total })}</Text>
                </HStack>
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
                        description={item.kind === "theory" ? text.stepTheory : text.stepTask}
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
              </>
            )}
          </VStack>
        </ScrollableArea>
      </StackItem>
      {step && (
        <>
          <Divider variant="subtle" />
          <HStack
            align="center"
            justify="between"
            gap={2}
            paddingBlock={4}
            style={{ paddingInline: inset, flexWrap: "wrap" }}
          >
            <Text color="secondary">{fillIn(text.stepNumber, { number: index + 1, total })}</Text>
            <HStack align="center" gap={2}>
              <IconButton
                variant="secondary"
                size="lg"
                label={text.back}
                tooltip={text.lessonStepsTitle}
                icon={<Icon icon={ArrowLeftIcon} size="sm" />}
                onClick={onCloseStep}
              />
              {nextStep && (
                <Button
                  variant="primary"
                  label={text.nextStep}
                  size="lg"
                  endContent={<Icon icon={ArrowRightIcon} size="sm" />}
                  onClick={() => onOpenStep(nextStep.id)}
                />
              )}
            </HStack>
          </HStack>
        </>
      )}
    </Stack>
  );
}
