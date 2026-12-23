// Shows and hides the panel of the open lesson, in the command bar of the IDE. While the panel is
// hidden the progress of the lesson is shown here, except on a phone: there the button needs the room.
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { PanelRightClose, PanelRightOpen } from "lucide-react";
import type { JSX, Ref } from "react";

import type { Lesson } from "../../core/lessons/format.ts";
import { lessonProgress } from "../../core/lessons/progress.ts";
import type { LessonProgress } from "../../core/lessons/progress.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import { useLocale } from "../../shared/i18n.tsx";

export interface LessonToggleProps {
  ref?: Ref<HTMLButtonElement>;
  lesson: Lesson;
  progress: LessonProgress;
  isOpen: boolean;
  onToggle: () => void;
}

export function LessonToggle({ ref, lesson, progress, isOpen, onToggle }: LessonToggleProps): JSX.Element {
  const { locale, text } = useLocale();
  const { done, total, isComplete } = lessonProgress(lesson, progress);
  const narrow = useMediaQuery("(max-width: 30rem)");
  const label = isOpen ? text.collapseLesson : text.expandLesson;
  return (
    <HStack gap={2} align="center">
      {isOpen || narrow ? null : (
        <HStack width="4rem">
          <ProgressBar
            label={fillIn(text.lessonProgress, { title: lesson.title[locale] })}
            isLabelHidden
            variant={isComplete ? "success" : "accent"}
            value={done}
            max={total}
          />
        </HStack>
      )}
      <IconButton
        ref={ref}
        label={label}
        tooltip={label}
        variant={isOpen ? "studioOn" : "studio"}
        size="lg"
        icon={<Icon icon={isOpen ? PanelRightClose : PanelRightOpen} size="md" />}
        aria-expanded={isOpen}
        onClick={onToggle}
      />
    </HStack>
  );
}
