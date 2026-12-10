// The Lesson button of the IDE header and its dialog: free mode or one of the lessons.
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import type { JSX } from "react";

import type { Lesson } from "../../core/lessons/format.ts";
import { lessonProgress } from "../../core/lessons/progress.ts";
import type { LessonProgress } from "../../core/lessons/progress.ts";
import type { ProjectSession } from "../../core/shared/project-session.ts";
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
  /** The project session: unsaved work is not lost when a lesson opens. */
  projects?: ProjectSession | null;
}

export function LessonPicker({
  lessons,
  openLessonId,
  onChoose,
  progressOf,
  projects = null,
}: LessonPickerProps): JSX.Element {
  const { locale, text } = useLocale();
  const [open, setOpen] = useState(false);

  const choose = (id: string | null): void => {
    // A lesson opens its own project: work without a project would be lost, so ask first.
    if (
      id !== null &&
      id !== openLessonId &&
      projects !== null &&
      projects.state().project === null &&
      projects.hasUnsavedWork() &&
      !window.confirm(text.confirmDiscard)
    )
      return;
    onChoose(id);
    setOpen(false);
  };

  return (
    <>
      <Button label={text.lessonButton} onClick={() => setOpen(true)} />
      <Dialog isOpen={open} onOpenChange={setOpen}>
        <DialogHeader title={text.lessonsTitle} onOpenChange={setOpen} />
        <VStack gap={3} padding={4}>
          {lessons.length === 0 ? <Text>{text.noLessons}</Text> : null}
          <List>
            <ListItem label={text.freeMode} isSelected={openLessonId === null} onClick={() => choose(null)} />
            {(open ? lessons : []).map((lesson) => {
              const { done, total, isComplete } = lessonProgress(lesson, progressOf(lesson.id));
              return (
                <ListItem
                  key={lesson.id}
                  label={lesson.title[locale]}
                  description={lesson.summary[locale]}
                  isSelected={lesson.id === openLessonId}
                  endContent={
                    <HStack gap={2} align="center">
                      <ProgressBar
                        label={fillIn(text.lessonProgress, { title: lesson.title[locale] })}
                        isLabelHidden
                        value={done}
                        max={total}
                      />
                      {isComplete ? <Text type="supporting">{text.lessonDone}</Text> : null}
                    </HStack>
                  }
                  onClick={() => choose(lesson.id)}
                />
              );
            })}
          </List>
        </VStack>
      </Dialog>
    </>
  );
}
