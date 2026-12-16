// What the page and the calendar tell each other. Kept apart from the calendar itself, so the page
// can use the types without loading FullCalendar (the calendar is a lazy chunk).
import type { LessonStatus } from "../../../core/shared/panel-api.ts";
import type { Locale } from "../../../core/shared/locale.ts";
import type { TeacherPalette } from "./teacher-palette.ts";

export type CalendarView = "timeGridDay" | "timeGridWeek" | "dayGridMonth";

/** A lesson as the calendar draws it. */
export interface CalendarLesson {
  id: number;
  /** The group's name. */
  title: string;
  start: Date;
  end: Date;
  status: LessonStatus;
  /** The status in words: a status is never told by colour alone. */
  statusLabel: string;
  teacherId: number;
  /** Shown in the lesson for an admin, who sees several teachers; null for a teacher. */
  teacherName: string | null;
  palette: TeacherPalette;
  /** Can be dragged and resized: planned, and no request for it is running. */
  editable: boolean;
}

/** What the calendar shows: the range of the lessons to ask for and the title of the period. */
export interface CalendarRange {
  start: Date;
  end: Date;
  title: string;
}

/** A lesson dragged or resized; call `revert` to put it back. */
export interface LessonDrop {
  id: number;
  start: Date;
  end: Date;
  revert: () => void;
}

export interface ScheduleCalendarProps {
  lessons: CalendarLesson[];
  view: CalendarView;
  locale: Locale;
  /** The current time: the calendar's "today" and the line of the present moment. */
  now: Date;
  /** The visible range changed (also when the calendar opens). */
  onRange: (range: CalendarRange) => void;
  /** A click on an empty slot; `allDay` for a day of the month view, which has no time. */
  onSlotClick: (date: Date, allDay: boolean) => void;
  onLessonClick: (id: number) => void;
  onLessonDrop: (change: LessonDrop) => void;
  ref?: React.Ref<ScheduleCalendarHandle>;
}

/** What the page may ask of the calendar. */
export interface ScheduleCalendarHandle {
  prev: () => void;
  next: () => void;
  today: () => void;
}
