// What to tell a teacher or an admin about a failed lesson request, in the interface language:
// every code has its own text, never the server's English. A conflict lists who is busy and when.
import { personLabel, PanelApiError } from "../../../core/shared/panel-api.ts";
import type { ScheduleConflict } from "../../../core/shared/panel-api.ts";
import { formatDay, formatSpan } from "../../../core/shared/schedule-dates.ts";
import { fillIn } from "../../../core/shared/ui-text.ts";
import type { UiText } from "../../../core/shared/ui-text.ts";
import type { Locale } from "../../../core/shared/locale.ts";
import { describePanelError } from "../panel-errors.ts";

/** At most this many conflicts come from the server: more means the list is cut. */
const CONFLICT_LIMIT = 20;

export interface LessonProblem {
  /** One sentence. */
  message: string;
  /** Who is busy and when, one line each (a schedule conflict only). */
  lines: string[];
  /** The schedule on the screen is out of date: someone changed the lesson meanwhile. */
  stale: boolean;
}

/** "Учитель Борис занят 10 июня, 13:00–14:00" for one busy person. */
export function conflictLine(conflict: ScheduleConflict, text: UiText, locale: Locale): string {
  const start = new Date(conflict.starts_at);
  return fillIn(conflict.who === "teacher" ? text.conflictTeacher : text.conflictStudent, {
    who: personLabel(conflict.person),
    date: formatDay(start, locale),
    span: formatSpan(start, new Date(conflict.ends_at)),
  });
}

/**
 * @param err Whatever a lesson request threw.
 * @param text Interface texts.
 * @param locale The interface language, for the dates of a conflict.
 */
export function describeLessonProblem(err: unknown, text: UiText, locale: Locale): LessonProblem {
  if (err instanceof PanelApiError) {
    switch (err.code) {
      case "schedule_conflict": {
        const conflicts = err.data?.conflicts ?? [];
        const lines = conflicts.map((conflict) => conflictLine(conflict, text, locale));
        if (conflicts.length >= CONFLICT_LIMIT) {
          lines.push(text.conflictMore);
        }
        return { message: text.conflictTitle, lines, stale: false };
      }
      case "lesson_closed":
        return { message: text.lessonChanged, lines: [], stale: true };
      case "lesson_not_found":
        return { message: text.lessonNotFound, lines: [], stale: true };
      case "lesson_not_started":
        return { message: text.lessonNotStarted, lines: [], stale: false };
      case "lesson_not_conducted":
        return { message: text.lessonNotConducted, lines: [], stale: true };
    }
    if (err.status === 422) {
      return { message: text.lessonInvalidTime, lines: [], stale: false };
    }
  }
  return { message: describePanelError(err, text), lines: [], stale: false };
}
