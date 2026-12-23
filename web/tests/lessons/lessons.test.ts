// @vitest-environment node
// Every lesson folder of the app, the template included, reads without errors.

import { describe, expect, it } from "vitest";

import { buildCatalog, type LessonFiles } from "../../src/core/lessons/catalog.ts";
import { readProject } from "../../src/core/constructor/project.ts";
import { readPythonProject } from "../../src/core/python-project.ts";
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
  it("the course has complete translations and a task to run in every lesson", () => {
    const course = LESSONS.filter((lesson) => lesson.language === "blocks");
    expect(course.slice(0, 24).map(({ order }) => order)).toEqual(
      Array.from({ length: 24 }, (_, i) => i + 1),
    );
    for (const lesson of course) {
      expect(
        lesson.steps.some((step) => step.kind === "task" && step.check.type === "run-ok"),
        lesson.id,
      ).toBe(true);
      for (const step of lesson.steps) {
        const label = `${lesson.id}/${step.id}`;
        expect(step.body.ru.trim(), label).not.toBe("");
        expect(step.body["pt-br"].trim(), label).not.toBe("");
        const hints = step.kind === "task" ? step.hints["pt-br"] : [];
        expect([step.title["pt-br"], step.body["pt-br"], ...hints].join(" "), label).not.toMatch(/[а-яё]/i);
      }
    }
  });

  it("the Python course has 36 translated lessons, each with a task to run", () => {
    const course = LESSONS.filter((lesson) => lesson.language === "python");
    expect(course.map(({ order }) => order)).toEqual(Array.from({ length: 36 }, (_, i) => i + 1));
    for (const lesson of course) {
      expect(
        lesson.steps.some((step) => step.kind === "task" && step.check.type === "run-ok"),
        lesson.id,
      ).toBe(true);
      for (const step of lesson.steps) {
        const hints = step.kind === "task" ? step.hints["pt-br"] : [];
        const label = `${lesson.id}/${step.id}`;
        expect([step.title["pt-br"], step.body["pt-br"], ...hints].join(" "), label).not.toMatch(/[а-яё]/i);
      }
    }
  });

  it("the last three stages share the adventure project and reject an unknown source", () => {
    const stages = LESSONS.filter(
      (lesson) => lesson.order >= 22 && lesson.order <= 24 && lesson.language === "blocks",
    );
    expect(stages.map((lesson) => lesson.projectLesson)).toEqual(["adventure", "adventure", "adventure"]);
    const catalog = allFiles();
    const path = Object.keys(catalog.lessons).find((key) => key.endsWith("/route/lesson.json"))!;
    catalog.lessons[path] = { ...Object(catalog.lessons[path]), projectLesson: "unknown" };
    expect(() => buildCatalog(catalog)).toThrow(/projectLesson/);
  });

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

  it("every Python starter opens in Python MC", () => {
    for (const lesson of buildCatalog(allFiles())) {
      if (lesson.language !== "python" || lesson.starter === null) continue;
      expect(Object.keys(readPythonProject(lesson.starter)), lesson.id).toContain("main.py");
    }
  });
});
