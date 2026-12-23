// What a lesson did to the balance, told by the journal of lessons.
import type { LedgerEntry, MyLesson } from "../../core/account.ts";

export type LessonCharge = "charged" | "returned";

/**
 * A row belongs to the lesson that started at the same moment, and the last such row says how things
 * stand: a lesson may be given back and charged again.
 * @param lesson
 * @param entries Rows of the history, in any order.
 * @returns Undefined when the lesson did nothing to the balance.
 */
export function lessonCharge(lesson: MyLesson, entries: readonly LedgerEntry[]): LessonCharge | undefined {
  const start = Date.parse(lesson.starts_at);
  let last: LedgerEntry | undefined;
  for (const entry of entries) {
    if (
      (entry.kind === "lesson" || entry.kind === "lesson_return") &&
      entry.lesson_starts_at !== null &&
      Date.parse(entry.lesson_starts_at) === start &&
      (!last || entry.id > last.id)
    ) {
      last = entry;
    }
  }
  if (!last) {
    return undefined;
  }
  return last.kind === "lesson" ? "charged" : "returned";
}
