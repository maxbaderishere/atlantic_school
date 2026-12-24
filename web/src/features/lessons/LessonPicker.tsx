// Lesson selector dialog in the IDE header: free mode or structured lessons with progress.
import { BookOpenIcon, CheckCircleIcon, SparklesIcon } from "@heroicons/react/24/outline";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Divider } from "@astryxdesign/core/Divider";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Text } from "@astryxdesign/core/Text";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import type { JSX } from "react";

import type { Lesson } from "../../core/lessons/format.ts";
import { lessonProgress } from "../../core/lessons/progress.ts";
import type { LessonProgress } from "../../core/lessons/progress.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import { useLocale } from "../../shared/i18n.tsx";

export interface LessonPickerProps {
  lessons: readonly Lesson[];
  /** The id of the open lesson; null in free mode. */
  openLessonId: string | null;
  /** A lesson id, or null for free mode. */
  onChoose: (id: string | null) => void;
  /** Progress of a lesson; read when the dialog is shown. */
  progressOf: (lessonId: string) => LessonProgress;
}

/** Wide enough for the lesson titles next to their progress. */
const DIALOG_WIDTH = 560;

export function LessonPicker({
  lessons,
  openLessonId,
  onChoose,
  progressOf,
}: LessonPickerProps): JSX.Element {
  const { locale, text } = useLocale();
  const phone = useMediaQuery("(max-width: 30rem)");
  // Leave room for the panel toggle even beside a long project name.
  const compact = phone && openLessonId !== null;
  const [open, setOpen] = useState(false);

  const choose = (id: string | null): void => {
    onChoose(id);
    setOpen(false);
  };

  return (
    <>
      <Button
        label={text.lessonButton}
        variant="studio"
        size="lg"
        isIconOnly={compact}
        tooltip={compact ? text.lessonsTitle : undefined}
        icon={<Icon icon={BookOpenIcon} size="md" />}
        onClick={() => setOpen(true)}
      />
      <Dialog isOpen={open} onOpenChange={setOpen} width={DIALOG_WIDTH}>
        {/* The dialog clips what does not fit: LayoutContent scrolls the list under the title. */}
        <Layout
          header={<DialogHeader title={text.lessonsTitle} onOpenChange={setOpen} />}
          content={
            <LayoutContent padding={4}>
              <VStack gap={3}>
                {lessons.length === 0 ? <Text color="secondary">{text.noLessons}</Text> : null}
                <List>
                  <ListItem
                    label={text.freeMode}
                    startContent={<Icon icon={SparklesIcon} size="sm" color="accent" />}
                    isSelected={openLessonId === null}
                    onClick={() => choose(null)}
                  />
                </List>
                {open && lessons.length > 0 ? <Divider variant="subtle" /> : null}
                {open && lessons.length > 0 ? (
                  <List>
                    {lessons.map((lesson) => {
                      const { done, total, isComplete } = lessonProgress(lesson, progressOf(lesson.id));
                      return (
                        <ListItem
                          key={lesson.id}
                          label={lesson.title[locale]}
                          description={
                            <Text type="supporting" color="secondary">
                              {lesson.summary[locale]}
                            </Text>
                          }
                          startContent={
                            <Icon
                              icon={isComplete ? CheckCircleIcon : BookOpenIcon}
                              size="sm"
                              color={isComplete ? "success" : "secondary"}
                            />
                          }
                          isSelected={lesson.id === openLessonId}
                          endContent={
                            <HStack gap={2} align="center">
                              <ProgressBar
                                label={fillIn(text.lessonProgress, { title: lesson.title[locale] })}
                                isLabelHidden
                                variant={isComplete ? "success" : "accent"}
                                value={done}
                                max={total}
                              />
                              {isComplete ? <Token label={text.lessonDone} size="sm" color="green" /> : null}
                            </HStack>
                          }
                          onClick={() => choose(lesson.id)}
                        />
                      );
                    })}
                  </List>
                ) : null}
              </VStack>
            </LayoutContent>
          }
        />
      </Dialog>
    </>
  );
}
