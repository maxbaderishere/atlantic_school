// Format of a lesson folder: lesson.json, texts per language, images and the starter project.
// readLesson checks all of it and names the lesson and the file in every error.

import { LOCALES, type Locale } from "../shared/locale.ts";
import { assertPlainImages, imagePaths, resolveImages, splitHints } from "./markdown.ts";

export const LESSON_FORMAT = "lesson";
export const LESSON_VERSION = 1;
export const LESSON_LANGUAGES = ["blocks", "python"] as const;
export const CHECK_TYPES = ["run-ok", "none"] as const;

export type LessonLanguage = (typeof LESSON_LANGUAGES)[number];
export type CheckType = (typeof CHECK_TYPES)[number];

/** The `format` of the project data of each lesson language. */
export const PROJECT_FORMAT_OF: Record<LessonLanguage, "mcconstructor" | "python"> = {
  blocks: "mcconstructor",
  python: "python",
};

export type LocalizedText = Readonly<Record<Locale, string>>;

export interface TheoryStep {
  kind: "theory";
  id: string;
  title: LocalizedText;
  body: LocalizedText;
}

export interface TaskStep {
  kind: "task";
  id: string;
  title: LocalizedText;
  body: LocalizedText;
  hints: Readonly<Record<Locale, readonly string[]>>;
  check: { type: CheckType };
}

export type LessonStep = TheoryStep | TaskStep;

export interface Lesson {
  id: string;
  /** Continue the named lesson's project while keeping separate step progress. */
  projectLesson?: string;
  order: number;
  language: LessonLanguage;
  title: LocalizedText;
  summary: LocalizedText;
  steps: readonly LessonStep[];
  starter: object | null;
}

/** The files of one lesson folder. */
export interface LessonFolder {
  folder: string;
  json: unknown;
  /** File name to text, e.g. "intro.ru.md". */
  texts: Readonly<Record<string, string>>;
  /** "images/tower.png" to its URL. */
  images: Readonly<Record<string, string>>;
  starter?: unknown;
}

export class LessonError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LessonError";
  }
}

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MAX_TITLE = 56;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

type Fail = (file: string, problem: string) => never;

function onlyKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
  where: string,
  fail: Fail,
  file: string,
): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) fail(file, `${where} has an unknown field "${key}"`);
  }
}

function readText(value: unknown, what: string, fail: Fail, file: string): LocalizedText {
  if (!isRecord(value)) return fail(file, `${what} must be an object with ${LOCALES.join(", ")}`);
  onlyKeys(value, LOCALES, what, fail, file);
  const result: Partial<Record<Locale, string>> = {};
  for (const locale of LOCALES) {
    const text = value[locale];
    if (typeof text !== "string" || text.trim() === "")
      fail(file, `${what}.${locale} must be a non-empty string`);
    result[locale] = text;
  }
  return result as LocalizedText;
}

function readId(value: unknown, what: string, fail: Fail, file: string): string {
  if (typeof value !== "string" || !ID.test(value))
    return fail(file, `${what} must be lowercase words joined by "-"`);
  return value;
}

type Reader = (folder: LessonFolder, fail: Fail) => Lesson;

/** One reader per version: an old version gets its own function when the format changes. */
const READERS: Readonly<Record<number, Reader>> = { 1: readVersion1 };

/**
 * Reads and checks a lesson folder.
 * @throws LessonError naming the lesson and the file.
 */
export function readLesson(folder: LessonFolder): Lesson {
  const fail: Fail = (file, problem) => {
    throw new LessonError(`Lesson "${folder.folder}": ${file} ${problem}`);
  };
  const json = folder.json;
  if (!isRecord(json)) return fail("lesson.json", "must be an object");
  if (json["format"] !== LESSON_FORMAT) return fail("lesson.json", `format must be "${LESSON_FORMAT}"`);
  const version = json["version"];
  if (typeof version !== "number" || !Number.isInteger(version))
    return fail("lesson.json", "version must be an integer");
  if (version > LESSON_VERSION) return fail("lesson.json", `version ${version} is newer than this app reads`);
  const reader = READERS[version];
  if (version < 1 || reader === undefined) return fail("lesson.json", `version ${version} is not supported`);
  return reader(folder, fail);
}

function readVersion1(folder: LessonFolder, fail: Fail): Lesson {
  const file = "lesson.json";
  const json = folder.json as Record<string, unknown>;
  onlyKeys(
    json,
    ["format", "version", "id", "order", "language", "title", "summary", "steps", "projectLesson"],
    "lesson.json",
    fail,
    file,
  );

  const id = readId(json["id"], "id", fail, file);
  if (id !== folder.folder) fail(file, `id "${id}" must equal the folder name`);
  const order = json["order"];
  if (typeof order !== "number" || !Number.isInteger(order) || order < 1)
    fail(file, "order must be an integer >= 1");
  const language = json["language"];
  if (!(LESSON_LANGUAGES as readonly unknown[]).includes(language)) {
    fail(file, `language must be one of ${LESSON_LANGUAGES.join(", ")}`);
  }
  const title = readText(json["title"], "title", fail, file);
  for (const locale of LOCALES) {
    if (title[locale].length > MAX_TITLE)
      fail(file, `title.${locale} is longer than ${MAX_TITLE} characters`);
  }
  const summary = readText(json["summary"], "summary", fail, file);

  const rawSteps = json["steps"];
  if (!Array.isArray(rawSteps) || rawSteps.length === 0) return fail(file, "steps must be a non-empty array");

  const language_ = language as LessonLanguage;
  const used = new Set<string>();
  const seen = new Set<string>();
  const steps: LessonStep[] = rawSteps.map((raw: unknown, index) => {
    const where = `steps[${index}]`;
    if (!isRecord(raw)) return fail(file, `${where} must be an object`);
    const stepId = readId(raw["id"], `${where}.id`, fail, file);
    if (seen.has(stepId)) fail(file, `${where}.id "${stepId}" is repeated`);
    seen.add(stepId);
    const kind = raw["kind"];
    if (kind !== "theory" && kind !== "task") return fail(file, `${where}.kind must be "theory" or "task"`);
    onlyKeys(
      raw,
      kind === "task" ? ["id", "kind", "title", "check"] : ["id", "kind", "title"],
      where,
      fail,
      file,
    );
    const stepTitle = readText(raw["title"], `${where}.title`, fail, file);

    const bodies: Partial<Record<Locale, string>> = {};
    const hints: Partial<Record<Locale, readonly string[]>> = {};
    for (const locale of LOCALES) {
      const name = `${stepId}.${locale}.md`;
      used.add(name);
      const text = folder.texts[name];
      if (text === undefined) return fail(name, "is missing");
      let parts: { body: string; hints: string[] };
      try {
        parts = splitHints(text);
        if (kind === "theory" && parts.hints.length > 0) throw new Error(`a theory step cannot have hints`);
        for (const source of [parts.body, ...parts.hints]) {
          assertPlainImages(source);
          for (const path of imagePaths(source)) {
            if (!path.startsWith("images/")) throw new Error(`image "${path}" must be in images/`);
          }
        }
        bodies[locale] = resolveImages(parts.body, folder.images);
        hints[locale] = parts.hints.map((hint) => resolveImages(hint, folder.images));
      } catch (error) {
        return fail(name, error instanceof Error ? error.message : String(error));
      }
    }
    if (kind === "theory") {
      return { kind, id: stepId, title: stepTitle, body: bodies as LocalizedText };
    }
    const counts = LOCALES.map((locale) => hints[locale]?.length ?? 0);
    if (new Set(counts).size > 1) {
      return fail(
        `${stepId}.*.md`,
        `has a different number of hints in each language (${counts.join(", ")})`,
      );
    }
    const check = raw["check"];
    if (!isRecord(check)) return fail(file, `${where}.check must be an object`);
    onlyKeys(check, ["type"], `${where}.check`, fail, file);
    const type = check["type"];
    if (!(CHECK_TYPES as readonly unknown[]).includes(type)) {
      return fail(file, `${where}.check.type must be one of ${CHECK_TYPES.join(", ")}`);
    }
    return {
      kind,
      id: stepId,
      title: stepTitle,
      body: bodies as LocalizedText,
      hints: hints as Readonly<Record<Locale, readonly string[]>>,
      check: { type: type as CheckType },
    };
  });

  for (const name of Object.keys(folder.texts)) {
    if (!used.has(name)) fail(name, "belongs to no step or language");
  }

  let starter: object | null = null;
  if (folder.starter !== undefined) {
    const data = folder.starter;
    if (!isRecord(data)) return fail("starter.json", "must be an object");
    const expected = PROJECT_FORMAT_OF[language_];
    if (data["format"] !== expected) fail("starter.json", `format must be "${expected}"`);
    starter = data;
  }

  const projectLesson = json["projectLesson"];
  if (projectLesson !== undefined && starter !== null)
    fail(file, "a lesson continuing a project cannot have its own starter");
  return {
    id,
    ...(projectLesson === undefined
      ? {}
      : { projectLesson: readId(projectLesson, "projectLesson", fail, file) }),
    order: order,
    language: language_,
    title,
    summary,
    steps,
    starter,
  };
}
