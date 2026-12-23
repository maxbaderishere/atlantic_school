import { describe, expect, it, vi } from "vitest";

import type { ProjectsApi, ProjectSummary } from "../../../src/core/shared/projects-api.ts";
import { loadRecentProjects, rememberProject } from "../../../src/features/account/recent-projects.ts";

function project(id: number, language: ProjectSummary["language"], day: number): ProjectSummary {
  const changed = `2026-12-0${day}T10:00:00Z`;
  return { id, name: `p${id}`, language, revision: 1, created_at: changed, updated_at: changed };
}

describe("recent projects", () => {
  it("takes the three newest of both languages", async () => {
    const list = vi.fn(async (language: ProjectSummary["language"]) =>
      language === "python"
        ? [project(1, "python", 5), project(2, "python", 1)]
        : [project(3, "mcconstructor", 7), project(4, "mcconstructor", 3)],
    );
    const shown = await loadRecentProjects({ list } as unknown as ProjectsApi);
    expect(shown.map((item) => item.id)).toEqual([3, 1, 4]);
  });

  it("remembers the project where the editor looks for it", () => {
    const setItem = vi.fn();
    rememberProject("user-1", { id: 7, language: "mcconstructor" }, { setItem });
    expect(setItem).toHaveBeenCalledWith("mcide:project:mcconstructor:user-1", "7");
  });

  it("goes on when the storage is blocked", () => {
    const setItem = () => {
      throw new Error("blocked");
    };
    expect(() => rememberProject("user-1", { id: 7, language: "python" }, { setItem })).not.toThrow();
  });
});
