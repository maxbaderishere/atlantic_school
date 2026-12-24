// What the student's home page says, in words: the nearest class, the week, the balance and the lesson
// to go on with.
import { splitLessons } from "../../core/account.ts";
import type { Balance, LessonKind, MyLesson } from "../../core/account.ts";
import type { Locale } from "../../core/shared/locale.ts";
import { apiWeekday, formatDay, formatSpan, localDateKey } from "../../core/shared/schedule-dates.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import type { UiText } from "../../core/shared/ui-text.ts";
import { currentLesson } from "../account/course-progress.ts";
import type { CourseData } from "../account/course-progress.ts";

const DAYS_IN_WEEK = 7;
const SOON_MS = 3_600_000;

const capital = (words: string): string => words.charAt(0).toUpperCase() + words.slice(1);

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** Midnight of the Monday of this week. */
export function weekStart(now: Date): Date {
  return addDays(now, -apiWeekday(now));
}

/** "Среда, 23 декабря". */
export function longDay(date: Date, locale: Locale): string {
  return capital(
    new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }).format(date),
  );
}

/** "Сегодня", "Завтра" or "Вчера"; null for any other day. */
function nearDay(date: Date, now: Date, locale: Locale): string | null {
  const offset = [-1, 0, 1].find((days) => localDateKey(addDays(now, days)) === localDateKey(date));
  return offset === undefined
    ? null
    : capital(new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(offset, "day"));
}

/** When a project was changed: "Сегодня", "Вчера" or "12 декабря". */
export function changedOn(iso: string, now: Date, locale: Locale): string {
  const date = new Date(iso);
  return nearDay(date, now, locale) ?? formatDay(date, locale);
}

export interface NextClass {
  /** "Сегодня, 17:00–17:45". */
  when: string;
  group: string;
  teacher: string;
  state: "later" | "soon" | "now";
}

export function nextClass(lessons: MyLesson[], now: Date, locale: Locale): NextClass | null {
  const [lesson] = splitLessons(lessons, now)
    .upcoming.filter((item) => item.status === "planned")
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  if (!lesson) {
    return null;
  }
  const start = new Date(lesson.starts_at);
  const day =
    nearDay(start, now, locale) ??
    capital(
      new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "long" }).format(start),
    );
  const left = start.getTime() - now.getTime();
  return {
    when: `${day}, ${formatSpan(start, new Date(lesson.ends_at))}`,
    group: lesson.group,
    teacher: lesson.teacher.name ?? lesson.teacher.mc_nick,
    state: left <= 0 ? "now" : left < SOON_MS ? "soon" : "later",
  };
}

export interface WeekDay {
  key: string;
  /** "Пн". */
  name: string;
  number: number;
  isToday: boolean;
  hasClass: boolean;
}

/** This week, Monday first. */
export function thisWeek(lessons: MyLesson[], now: Date, locale: Locale): WeekDay[] {
  const busy = new Set(
    lessons
      .filter((lesson) => lesson.status !== "cancelled")
      .map((lesson) => localDateKey(new Date(lesson.starts_at))),
  );
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" });
  const monday = weekStart(now);
  return Array.from({ length: DAYS_IN_WEEK }, (_, index) => {
    const date = addDays(monday, index);
    const key = localDateKey(date);
    return {
      key,
      name: capital(weekday.format(date).replace(".", "")),
      number: date.getDate(),
      isToday: key === localDateKey(now),
      hasClass: busy.has(key),
    };
  });
}

export interface BalanceCount {
  kind: LessonKind;
  /** Below zero: lessons that are not paid for. */
  left: number;
  /** "уроков", in the form of the number. */
  unit: string;
  /** What is counted. */
  note: string;
}

/** The kinds of lessons that are counted; none when the balance is not kept. */
export function balanceCounts(balance: Balance, locale: Locale, text: UiText): BalanceCount[] {
  const rules = new Intl.PluralRules(locale);
  const kinds: readonly LessonKind[] = ["group", "individual"];
  return balance.tracked
    ? kinds
        .filter((kind) => balance[kind].used)
        .map((kind) => {
          const { left, low } = balance[kind];
          const form = rules.select(Math.abs(left));
          const debt =
            form === "one"
              ? text.balanceDebtOne
              : form === "few"
                ? text.balanceDebtFew
                : text.balanceDebtMany;
          const rest = kind === "group" ? text.homeLeftGroup : text.homeLeftIndividual;
          return {
            kind,
            left,
            unit:
              form === "one"
                ? text.homeLessonsOne
                : form === "few"
                  ? text.homeLessonsFew
                  : text.homeLessonsMany,
            note: left < 0 ? fillIn(debt, { count: -left }) : low ? `${rest}. ${text.balanceFew}` : rest,
          };
        })
    : [];
}

export interface LessonCard {
  course: string;
  /** "Урок 6 из 24". */
  position: string;
  title: string;
  /** "Шаг 3 из 5". */
  step: string;
  stepTitle: string;
  steps: { id: string; state: "done" | "current" | "ahead" }[];
  isStarted: boolean;
  href: string;
}

const COURSE_NAMES = { blocks: "McConstructor", python: "Python Minecraft" } as const;

/** The lesson to go on with; null when every lesson of both courses is done. */
export function lessonCard(data: CourseData, locale: Locale, text: UiText): LessonCard | null {
  const found = currentLesson(data, locale);
  const entry = data.lessons.find((lesson) => lesson.id === found?.lesson.id);
  if (!found || !entry) {
    return null;
  }
  const { course, lesson } = found;
  const done = new Set(data.records.find((record) => record.lesson_id === lesson.id)?.done);
  const current = entry.steps.findIndex((step) => !done.has(step.id));
  return {
    course: COURSE_NAMES[course.id],
    position: fillIn(text.homeLessonOf, { number: course.lessons.indexOf(lesson) + 1, total: course.total }),
    title: lesson.title,
    step: fillIn(text.homeStepOf, { number: current + 1, total: entry.steps.length }),
    stepTitle: entry.steps[current]?.title[locale] ?? "",
    steps: entry.steps.map(({ id }, index) => ({
      id,
      state: done.has(id) ? "done" : index === current ? "current" : "ahead",
    })),
    isStarted: lesson.state === "started",
    href: lesson.href,
  };
}
