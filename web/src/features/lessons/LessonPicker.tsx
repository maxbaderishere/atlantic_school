// The Lesson button of the IDE header and its dialog: free mode or one of the lessons.
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import type { JSX } from "react";

import type { Lesson } from "../../core/lessons/format.ts";
import { useLocale } from "../../shared/i18n.tsx";

export interface LessonPickerProps {
  lessons: readonly Lesson[];
  /** The id of the open lesson; null in free mode. */
  openLessonId: string | null;
  /** A lesson id, or null for free mode. */
  onChoose: (id: string | null) => void;
}

export function LessonPicker({ lessons, openLessonId, onChoose }: LessonPickerProps): JSX.Element {
  const { locale, text } = useLocale();
  const [open, setOpen] = useState(false);

  const choose = (id: string | null): void => {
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
            {lessons.map((lesson) => (
              <ListItem
                key={lesson.id}
                label={lesson.title[locale]}
                description={lesson.summary[locale]}
                isSelected={lesson.id === openLessonId}
                onClick={() => choose(lesson.id)}
              />
            ))}
          </List>
        </VStack>
      </Dialog>
    </>
  );
}
