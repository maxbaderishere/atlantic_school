import { describe, expect, it } from "vitest";

import { buildCatalog, type LessonFiles } from "../../../src/core/lessons/catalog.ts";
import { LessonError } from "../../../src/core/lessons/format.ts";

const text = (ru: string, ptBr: string): { ru: string; "pt-br": string } => ({ ru, "pt-br": ptBr });

function lessonJson(id: string, order: number): Record<string, unknown> {
  return {
    format: "lesson",
    version: 1,
    id,
    order,
    language: "blocks",
    title: text(`Урок ${id}`, `Lição ${id}`),
    summary: text("Начало", "Começo"),
    steps: [{ id: "intro", kind: "task", title: text("Башня", "Torre"), check: { type: "none" } }],
  };
}

const ROOT = "../../lessons";

function files(): LessonFiles {
  return {
    lessons: {
      [`${ROOT}/zeta/lesson.json`]: lessonJson("zeta", 1),
      [`${ROOT}/alpha/lesson.json`]: lessonJson("alpha", 2),
      [`${ROOT}/beta/lesson.json`]: lessonJson("beta", 1),
    },
    texts: {
      [`${ROOT}/zeta/intro.ru.md`]: "Башня ![t](images/tower.png)",
      [`${ROOT}/zeta/intro.pt-br.md`]: "Torre ![t](images/tower.png)",
      [`${ROOT}/alpha/intro.ru.md`]: "Привет",
      [`${ROOT}/alpha/intro.pt-br.md`]: "Olá",
      [`${ROOT}/beta/intro.ru.md`]: "Привет",
      [`${ROOT}/beta/intro.pt-br.md`]: "Olá",
    },
    images: { [`${ROOT}/zeta/images/tower.png`]: "/assets/tower.png" },
    starters: { [`${ROOT}/zeta/starter.json`]: { format: "mcconstructor", version: 1, workspace: {} } },
  };
}

describe("buildCatalog", () => {
  it("reads lessons from their folders and sorts them by order, then by id", () => {
    const lessons = buildCatalog(files());
    expect(lessons.map((lesson) => lesson.id)).toEqual(["beta", "zeta", "alpha"]);
  });

  it("gives each lesson its texts, images and starter", () => {
    const zeta = buildCatalog(files()).find((lesson) => lesson.id === "zeta");
    expect(zeta?.steps[0]).toMatchObject({ body: { ru: "Башня ![t](/assets/tower.png)" } });
    expect(zeta?.starter).toEqual({ format: "mcconstructor", version: 1, workspace: {} });
    const beta = buildCatalog(files()).find((lesson) => lesson.id === "beta");
    expect(beta?.starter).toBeNull();
  });

  it("fails when a folder has files but no lesson.json", () => {
    const broken = files();
    broken.texts[`${ROOT}/ghost/intro.ru.md`] = "text";
    expect(() => buildCatalog(broken)).toThrow(LessonError);
    expect(() => buildCatalog(broken)).toThrow(/Lesson "ghost": lesson\.json is missing/);
  });

  it("is empty without files", () => {
    expect(buildCatalog({ lessons: {}, texts: {}, images: {}, starters: {} })).toEqual([]);
  });
});
