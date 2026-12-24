// Both courses as the account shows them: what is done, and what to go on with.
import { createProgressApi } from "../../core/progress-api.ts";
import type { LessonRecord } from "../../core/progress-api.ts";
import type { Session } from "../../core/auth.ts";
import type { LessonLanguage } from "../../core/lessons/format.ts";
import { createLocalProgressStore, lessonProgress } from "../../core/lessons/progress.ts";
import { syncProgress } from "../../core/lessons/progress-sync.ts";
import type { Locale } from "../../core/shared/locale.ts";
import type { CourseEntry } from "../lessons/course-index.ts";
import type { Course, CourseLesson, CourseStep } from "./views/contract.ts";

const COURSES: readonly { id: Course["id"]; language: LessonLanguage; name: string; page: string }[] = [
  { id: "blocks", language: "blocks", name: "McConstructor", page: "/blocks" },
  { id: "python", language: "python", name: "Python", page: "/ide" },
];

export interface CourseData {
  lessons: readonly CourseEntry[];
  records: readonly LessonRecord[];
}

/**
 * The lessons and the progress in them: of the server and this computer together, or of this computer
 * alone while the server cannot be asked. What this computer has more of goes to the server.
 */
export async function loadCourseData(session: Session): Promise<CourseData> {
  const { COURSE_INDEX } = await import("../lessons/course-index.ts");
  const local = createLocalProgressStore(session.user.id);
  let records: LessonRecord[];
  try {
    records = await syncProgress(createProgressApi(session), local);
  } catch {
    records = local.lessonIds().map((id) => {
      const { done, hints, projectId } = local.load(id);
      // When it was changed is not kept here
      return { lesson_id: id, done: [...done], hints: { ...hints }, project_id: projectId, updated_at: "" };
    });
  }
  return { lessons: COURSE_INDEX, records };
}

export function courseList({ lessons, records }: CourseData, locale: Locale): Course[] {
  const byLesson = new Map(records.map((record) => [record.lesson_id, record]));
  return COURSES.map(({ id, language, name, page }) => {
    const shown: CourseLesson[] = lessons
      .filter((lesson) => lesson.language === language)
      .map((lesson) => {
        const record = byLesson.get(lesson.id);
        const { done, total, isComplete } = lessonProgress(lesson, { done: record?.done ?? [] });
        const isTouched =
          record !== undefined &&
          (done > 0 || record.project_id !== null || Object.values(record.hints).some((count) => count > 0));
        return {
          id: lesson.id,
          title: lesson.title[locale],
          state: isComplete ? "done" : isTouched ? "started" : "new",
          done,
          total,
          href: `${page}?lesson=${lesson.id}`,
        };
      });
    return {
      id,
      name,
      done: shown.filter((lesson) => lesson.state === "done").length,
      total: shown.length,
      lessons: shown,
    };
  });
}

/** A lesson and its course, as `courseList` gives them. */
export interface CurrentLesson {
  course: Course;
  lesson: CourseLesson;
}

/**
 * What to go on with: the started lesson that was changed last; else the next one not done after the
 * lesson changed last, in its course; without any progress the first lesson of McConstructor. A course
 * that is done gives way to the other.
 * @returns Null when every lesson of both courses is done.
 */
export function currentLesson(data: CourseData, locale: Locale): CurrentLesson | null {
  const courses = courseList(data, locale);
  const all = courses.flatMap((course) => course.lessons.map((lesson) => ({ course, lesson })));
  const changed = new Map(
    data.records.map((record) => [record.lesson_id, Date.parse(record.updated_at) || 0]),
  );
  const newestFirst = all
    .filter(({ lesson }) => lesson.state !== "new")
    .sort((a, b) => (changed.get(b.lesson.id) ?? 0) - (changed.get(a.lesson.id) ?? 0));

  const next = (): (typeof all)[number] | undefined => {
    const started = newestFirst.find(({ lesson }) => lesson.state === "started");
    if (started) {
      return started;
    }
    const last = newestFirst[0];
    const course = last?.course ?? courses[0]!;
    const after = course.lessons.slice(last ? course.lessons.indexOf(last.lesson) + 1 : 0);
    const lesson =
      after.find((item) => item.state !== "done") ?? course.lessons.find((item) => item.state !== "done");
    return lesson ? { course, lesson } : all.find((item) => item.lesson.state !== "done");
  };

  return next() ?? null;
}

/** `currentLesson` in the words of the account's overview. */
export function courseStep(data: CourseData, locale: Locale): CourseStep | null {
  const found = currentLesson(data, locale);
  if (!found) {
    return null;
  }
  const { course, lesson } = found;
  return {
    course: course.name,
    title: lesson.title,
    done: lesson.done,
    total: lesson.total,
    isStarted: lesson.state === "started",
    href: lesson.href,
  };
}
