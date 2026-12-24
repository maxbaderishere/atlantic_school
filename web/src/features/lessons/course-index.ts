// The lessons as a list: what the account needs to show progress, without the texts of the lessons
// (catalog.ts loads those, hundreds of kilobytes). Import it with import() to keep it out of the
// first chunk.
import type { LessonLanguage, LocalizedText } from "../../core/lessons/format.ts";

export interface CourseEntry {
  id: string;
  order: number;
  language: LessonLanguage;
  title: LocalizedText;
  steps: readonly { id: string; title: LocalizedText }[];
}

const files = import.meta.glob<CourseEntry>(["../../lessons/*/lesson.json", "!../../lessons/_template/**"], {
  eager: true,
  import: "default",
});

/** Every lesson, in the order of the catalog. The files are checked there and by tests/lessons. */
export const COURSE_INDEX: readonly CourseEntry[] = Object.values(files)
  .map(({ id, order, language, title, steps }) => ({
    id,
    order,
    language,
    title,
    steps: steps.map((step) => ({ id: step.id, title: step.title })),
  }))
  .sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
