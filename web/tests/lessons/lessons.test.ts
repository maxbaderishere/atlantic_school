// @vitest-environment node
// Every lesson folder of the app, the template included, reads without errors.

import { describe, expect, it } from "vitest";

import { buildCatalog, type LessonFiles } from "../../src/core/lessons/catalog.ts";
import { readProject } from "../../src/core/constructor/project.ts";
import { LESSONS } from "../../src/features/lessons/catalog.ts";
import { openWorkspace } from "../core/constructor/harness.ts";

const files: LessonFiles = {
  lessons: import.meta.glob<unknown>("../../src/lessons/*/lesson.json", {
    eager: true,
    import: "default",
  }),
  texts: import.meta.glob<string>("../../src/lessons/*/*.md", {
    eager: true,
    query: "?raw",
    import: "default",
  }),
  images: import.meta.glob<string>("../../src/lessons/*/images/*.{png,jpg,jpeg,gif,svg,webp}", {
    eager: true,
    query: "?url",
    import: "default",
  }),
  starters: import.meta.glob<unknown>("../../src/lessons/*/starter.json", {
    eager: true,
    import: "default",
  }),
};

/** The template's files are renamed, so that its id (`template`) is checked as well. */
function renamed(record: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(record).map(([path, value]) => [path.replace("/_template/", "/template/"), value]),
  );
}

function allFiles(): LessonFiles {
  return {
    lessons: renamed(files.lessons),
    texts: renamed(files.texts) as Record<string, string>,
    images: renamed(files.images) as Record<string, string>,
    starters: renamed(files.starters),
  };
}

function folders(): string[] {
  const names = Object.keys(files.lessons).map((path) => path.split("/").at(-2) ?? path);
  return names.filter((name) => name !== "_template").sort();
}

describe("lessons of the app", () => {
  it("every lesson folder reads without errors", () => {
    const lessons = buildCatalog(allFiles());
    expect(lessons.map((lesson) => lesson.id)).toContain("template");
  });

  it("the app lists every lesson but the template", () => {
    expect(LESSONS.map((lesson) => lesson.id).sort()).toEqual(folders());
  });

  it("every blocks starter opens in McConstructor", () => {
    for (const lesson of buildCatalog(allFiles())) {
      if (lesson.language !== "blocks" || lesson.starter === null) continue;
      const project = readProject(lesson.starter);
      openWorkspace(project.workspace).dispose();
    }
  });
});
