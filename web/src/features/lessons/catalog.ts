// The lessons of the app: every folder of src/lessons but _template, read at load time.
// A wrong lesson throws here, so the editor page does not open; tests/lessons shows why.

import { buildCatalog } from "../../core/lessons/catalog.ts";
import type { Lesson, LessonLanguage } from "../../core/lessons/format.ts";

export const LESSONS: readonly Lesson[] = buildCatalog({
  lessons: import.meta.glob<unknown>(["../../lessons/*/lesson.json", "!../../lessons/_template/**"], {
    eager: true,
    import: "default",
  }),
  texts: import.meta.glob<string>(["../../lessons/*/*.md", "!../../lessons/_template/**"], {
    eager: true,
    query: "?raw",
    import: "default",
  }),
  images: import.meta.glob<string>(
    ["../../lessons/*/images/*.{png,jpg,jpeg,gif,svg,webp}", "!../../lessons/_template/**"],
    {
      eager: true,
      query: "?url",
      import: "default",
    },
  ),
  starters: import.meta.glob<unknown>(["../../lessons/*/starter.json", "!../../lessons/_template/**"], {
    eager: true,
    import: "default",
  }),
});

/** The lessons of one language, in the order of the list. */
export function lessonsOf(language: LessonLanguage): readonly Lesson[] {
  return LESSONS.filter((lesson) => lesson.language === language);
}
