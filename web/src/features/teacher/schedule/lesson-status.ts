// The status of a lesson in words and the colour that goes with it in the card.
import type { LessonStatus } from "../../../core/shared/panel-api.ts";
import type { UiText } from "../../../core/shared/ui-text.ts";

export function statusLabel(status: LessonStatus, text: UiText): string {
  switch (status) {
    case "planned":
      return text.lessonStatusPlanned;
    case "conducted":
      return text.lessonStatusConducted;
    case "cancelled":
      return text.lessonStatusCancelled;
  }
}
