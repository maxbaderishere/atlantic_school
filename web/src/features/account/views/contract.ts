// The props of the account views: what a screen shows, already worded or sorted. A view asks the
// server for nothing; the requests and states live next to it, one level up.
import type { LessonKind, MyLesson } from "../../../core/account.ts";

/** One balance in words. */
export interface BalanceLine {
  kind: LessonKind;
  text: string;
  /** Few lessons are left (not said about a debt: the line names it). */
  few: boolean;
}

export interface BalanceLinesViewProps {
  lines: BalanceLine[];
}

export type BalanceViewProps =
  { status: "failed"; retry: () => Promise<void> } | { status: "ready"; lines: BalanceLine[] };

export interface LessonsViewProps {
  /** Lessons that are not over, the nearest first. */
  upcoming: MyLesson[];
  /** Lessons that are over, the newest first. */
  past: MyLesson[];
}
