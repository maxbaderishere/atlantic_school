// Catalog of lessons: groups the files found in src/lessons by folder and reads each folder.

import { LessonError, readLesson, type Lesson, type LessonFolder } from "./format.ts";

/** The files of all lessons; keys are paths as `import.meta.glob` gives them. */
export interface LessonFiles {
  lessons: Record<string, unknown>;
  texts: Record<string, string>;
  images: Record<string, string>;
  starters: Record<string, unknown>;
}

interface Draft {
  json?: unknown;
  hasJson: boolean;
  texts: Record<string, string>;
  images: Record<string, string>;
  starter?: unknown;
}

function segments(path: string): string[] {
  return path.split("/").filter((part) => part !== "");
}

/** Folder name and the rest of the path after it. */
function split(path: string, marker: "file" | "images"): { folder: string; rest: string } {
  const parts = segments(path);
  const at = marker === "images" ? parts.lastIndexOf("images") : parts.length - 1;
  const folder = parts[at - 1];
  if (at < 1 || folder === undefined)
    throw new LessonError(`Lesson file "${path}" is not inside a lesson folder`);
  return { folder, rest: parts.slice(at).join("/") };
}

/**
 * Builds the lessons from their files, sorted by `order` and then by `id`.
 * @throws LessonError when a folder has files but no lesson.json, or a lesson is wrong.
 */
export function buildCatalog(files: LessonFiles): Lesson[] {
  const drafts = new Map<string, Draft>();
  const draft = (folder: string): Draft => {
    let found = drafts.get(folder);
    if (found === undefined) {
      found = { hasJson: false, texts: {}, images: {} };
      drafts.set(folder, found);
    }
    return found;
  };

  for (const [path, json] of Object.entries(files.lessons)) {
    const { folder } = split(path, "file");
    const entry = draft(folder);
    entry.json = json;
    entry.hasJson = true;
  }
  for (const [path, text] of Object.entries(files.texts)) {
    const { folder, rest } = split(path, "file");
    draft(folder).texts[rest] = text;
  }
  for (const [path, url] of Object.entries(files.images)) {
    const { folder, rest } = split(path, "images");
    draft(folder).images[rest] = url;
  }
  for (const [path, starter] of Object.entries(files.starters)) {
    const { folder } = split(path, "file");
    draft(folder).starter = starter;
  }

  const lessons: Lesson[] = [];
  for (const [folder, entry] of drafts) {
    if (!entry.hasJson) throw new LessonError(`Lesson "${folder}": lesson.json is missing`);
    const source: LessonFolder = {
      folder,
      json: entry.json,
      texts: entry.texts,
      images: entry.images,
    };
    if (entry.starter !== undefined) source.starter = entry.starter;
    lessons.push(readLesson(source));
  }
  for (const lesson of lessons) {
    if (!lesson.projectLesson) continue;
    const source = lessons.find((item) => item.id === lesson.projectLesson);
    if (
      !source ||
      source.language !== lesson.language ||
      source.order >= lesson.order ||
      source.projectLesson
    ) {
      throw new LessonError(
        `Lesson "${lesson.id}": projectLesson must name an earlier, independent lesson of the same language`,
      );
    }
  }
  return lessons.sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
