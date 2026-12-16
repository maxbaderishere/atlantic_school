// Dates of the schedule. The server keeps UTC and takes aware times; the screen shows the wall clock
// of the browser's zone. Everything here works on local time and returns what the API needs.

/** The widest range of lessons the server answers for. */
export const MAX_RANGE_DAYS = 100;

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

/** The hour a lesson gets when a day of the month view is clicked: that view has no time. */
const DEFAULT_HOUR = 10;

/** How long a series lasts by default, in days. */
const DEFAULT_SERIES_DAYS = 28;

const pad = (value: number): string => String(value).padStart(2, "0");

/** The IANA name of the browser's time zone, such as "Europe/Berlin". */
export function browserZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** Day of the week as the API counts it: Monday is 0, Sunday is 6 (JS: Sunday is 0). */
export function apiWeekday(date: Date): number {
  return (date.getDay() + 6) % 7;
}

/** The local calendar date as "YYYY-MM-DD" (not the UTC slice of an ISO string). */
export function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The local wall clock as the value of a date-time field: "YYYY-MM-DDTHH:mm". */
export function toLocalInput(date: Date): string {
  return `${localDateKey(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** The inverse of `toLocalInput`; null for anything that is not a local date and time. */
export function fromLocalInput(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!match) {
    return null;
  }
  const [year, month, day, hour, minute] = match.slice(1).map(Number) as [
    number,
    number,
    number,
    number,
    number,
  ];
  const date = new Date(year, month - 1, day, hour, minute);
  // A date such as 31 February rolls over to March: that is not what was typed
  const same = date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  return same && !Number.isNaN(date.getTime()) ? date : null;
}

/** `date` plus real hours: an hour is an hour even on the night the clocks change. */
export function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * HOUR_MS);
}

/**
 * Where a new lesson starts after a click on the calendar.
 * @param clicked The clicked point.
 * @param allDay True for a day of the month view, which has no time.
 * @param now The current time.
 * @returns The clicked time; for a day of the month view the next full hour when it is today (after 23:00 tomorrow
 *   10:00, never a time that has passed), else 10:00.
 */
export function slotStart(clicked: Date, allDay: boolean, now: Date): Date {
  if (!allDay) {
    return clicked;
  }
  const day = new Date(clicked.getFullYear(), clicked.getMonth(), clicked.getDate(), DEFAULT_HOUR);
  if (localDateKey(clicked) !== localDateKey(now)) {
    return day;
  }
  const nextHour = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() + 1);
  if (localDateKey(nextHour) === localDateKey(now)) {
    return nextHour;
  }
  // After 23:00 the next full hour is tomorrow, and 10:00 of today has passed: tomorrow 10:00
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, DEFAULT_HOUR);
}

/**
 * The query of the lesson list for a visible range.
 * @returns ISO times of the start and the end, the range cut to MAX_RANGE_DAYS.
 */
export function rangeQuery(start: Date, end: Date): { from: string; to: string } {
  const limit = new Date(start.getTime() + MAX_RANGE_DAYS * DAY_MS);
  return { from: start.toISOString(), to: (end > limit ? limit : end).toISOString() };
}

/** The last day of a series by default: four weeks after the first lesson, as a local date. */
export function defaultUntil(start: Date): string {
  return localDateKey(new Date(start.getFullYear(), start.getMonth(), start.getDate() + DEFAULT_SERIES_DAYS));
}

const LOCALE_TAG = { ru: "ru", "pt-br": "pt-BR" } as const;

/** The day of the month and the month in words, in the browser's zone: "10 июня". */
export function formatDay(date: Date, locale: "ru" | "pt-br"): string {
  return new Intl.DateTimeFormat(LOCALE_TAG[locale], { day: "numeric", month: "long" }).format(date);
}

/** The time on the 24-hour clock, in the browser's zone: "09:05". */
export function formatTime(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false }).format(date);
}

/** A span of time: "09:05–10:05". */
export function formatSpan(start: Date, end: Date): string {
  return `${formatTime(start)}–${formatTime(end)}`;
}
