// The lessons of the McConstructor course for the landing page, read from src/lessons: only their
// titles, so the page does not load the lessons' texts and pictures. The Python lessons are a course
// of their own, the page does not list them.
import type { Locale } from "../../core/shared/locale.ts";

interface LessonHead {
  order: number;
  language: string;
  title: Record<Locale, string>;
}

const PART_SIZE = 4;

const HEADS = Object.values(
  import.meta.glob<LessonHead>(["../../lessons/*/lesson.json", "!../../lessons/_template/**"], {
    eager: true,
    import: "default",
  }),
)
  .filter((lesson) => lesson.language === "blocks")
  .sort((a, b) => a.order - b.order);

/** The titles of the lessons, by part of the course. */
export function courseParts(locale: Locale): string[][] {
  const titles = HEADS.map((lesson) => lesson.title[locale]);
  return Array.from({ length: Math.ceil(titles.length / PART_SIZE) }, (_, part) =>
    titles.slice(part * PART_SIZE, (part + 1) * PART_SIZE),
  );
}
