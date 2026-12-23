// Progress of a user in lessons, kept in localStorage under one key per user.

import type { LessonLanguage } from "./format.ts";

export interface LessonProgress {
  done: readonly string[];
  hints: Readonly<Record<string, number>>;
  projectId: number | null;
}

export const EMPTY_PROGRESS: LessonProgress = { done: [], hints: {}, projectId: null };

/** The project that was open before a lesson. */
export interface FreeProject {
  projectId: number | null;
}

export interface LessonProgressStore {
  load(lessonId: string): LessonProgress;
  save(lessonId: string, progress: LessonProgress): void;
  loadFreeProject(language: LessonLanguage): FreeProject | null;
  saveFreeProject(language: LessonLanguage, value: FreeProject | null): void;
  /** Ids of the projects of all lessons of the user. */
  projectIds(): number[];
  /** Ids of the lessons that have progress. */
  lessonIds(): string[];
}

interface Stored {
  version: 1;
  // Maps, not objects: keys come from JSON and may be "__proto__".
  lessons: Map<string, LessonProgress>;
  free: Map<string, FreeProject>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readProgress(value: unknown): LessonProgress | null {
  if (!isRecord(value)) return null;
  const { done, hints, projectId } = value;
  if (!Array.isArray(done) || !done.every((id) => typeof id === "string")) return null;
  if (!isRecord(hints) || !Object.values(hints).every((n) => typeof n === "number")) return null;
  if (projectId !== null && typeof projectId !== "number") return null;
  return { done, hints: hints as Record<string, number>, projectId };
}

function readFree(value: unknown): FreeProject | null {
  if (!isRecord(value)) return null;
  const { projectId } = value;
  if (projectId !== null && typeof projectId !== "number") return null;
  return { projectId };
}

function readStored(raw: string | null): Stored {
  const empty: Stored = { version: 1, lessons: new Map(), free: new Map() };
  if (raw === null) return empty;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return empty;
  }
  if (!isRecord(data) || data["version"] !== 1) return empty;
  const lessons = new Map<string, LessonProgress>();
  if (isRecord(data["lessons"])) {
    for (const [id, value] of Object.entries(data["lessons"])) {
      const progress = readProgress(value);
      if (progress !== null) lessons.set(id, progress);
    }
  }
  const free = new Map<string, FreeProject>();
  if (isRecord(data["free"])) {
    for (const [language, value] of Object.entries(data["free"])) {
      const project = readFree(value);
      if (project !== null) free.set(language, project);
    }
  }
  return { version: 1, lessons, free };
}

/** Progress in `localStorage` (or any storage) under `mcide:lessons:<userId>`. */
export function createLocalProgressStore(
  userId: string,
  given?: Pick<Storage, "getItem" | "setItem">,
): LessonProgressStore {
  const key = `mcide:lessons:${userId}`;
  // Taken lazily, inside try: a blocked localStorage throws from the getter itself.
  const storage = () => given ?? globalThis.localStorage;
  const read = (): Stored => {
    try {
      return readStored(storage().getItem(key));
    } catch {
      return readStored(null);
    }
  };
  const write = (stored: Stored): void => {
    try {
      storage().setItem(
        key,
        JSON.stringify({
          version: 1,
          lessons: Object.fromEntries(stored.lessons),
          free: Object.fromEntries(stored.free),
        }),
      );
    } catch {
      // Storage is blocked: progress is not kept between page loads (the lesson mode hook holds it in memory).
    }
  };
  return {
    load: (lessonId) => read().lessons.get(lessonId) ?? EMPTY_PROGRESS,
    save(lessonId, progress) {
      const stored = read();
      stored.lessons.set(lessonId, progress);
      write(stored);
    },
    loadFreeProject: (language) => read().free.get(language) ?? null,
    saveFreeProject(language, value) {
      const stored = read();
      if (value === null) stored.free.delete(language);
      else stored.free.set(language, value);
      write(stored);
    },
    projectIds: () =>
      [...read().lessons.values()]
        .map((progress) => progress.projectId)
        .filter((id): id is number => id !== null),
    lessonIds: () => [...read().lessons.keys()],
  };
}

/** How many steps of the lesson are done; ids that are not in the lesson do not count. */
export function lessonProgress(
  lesson: { steps: readonly { id: string }[] },
  progress: Partial<LessonProgress> & Pick<LessonProgress, "done">,
): { done: number; total: number; isComplete: boolean } {
  const ids = new Set(lesson.steps.map((step) => step.id));
  const done = new Set(progress.done.filter((id) => ids.has(id))).size;
  const total = ids.size;
  return { done, total, isComplete: total > 0 && done === total };
}

/** The title if free, otherwise "title (2)", "title (3)"... */
export function lessonProjectName(title: string, taken: readonly string[]): string {
  if (!taken.includes(title)) return title;
  let n = 2;
  while (taken.includes(`${title} (${n})`)) n += 1;
  return `${title} (${n})`;
}
