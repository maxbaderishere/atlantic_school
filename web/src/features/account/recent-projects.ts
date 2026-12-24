// The last projects of both languages, and how an editor is told to open one of them.
import type { ProjectLanguage, ProjectsApi, ProjectSummary } from "../../core/shared/projects-api.ts";

const SHOWN = 3;

/** The editor of each language of projects. */
export const EDITORS: Readonly<Record<ProjectLanguage, { page: string; name: string }>> = {
  python: { page: "/ide", name: "Python" },
  mcconstructor: { page: "/blocks", name: "McConstructor" },
};

/** Every project of both languages, the latest changed first. */
export async function loadAllProjects(api: ProjectsApi): Promise<ProjectSummary[]> {
  const [python, blocks] = await Promise.all([api.list("python"), api.list("mcconstructor")]);
  return [...python, ...blocks].sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
}

/** The newest `SHOWN` projects of both languages, the latest changed first. */
export async function loadRecentProjects(api: ProjectsApi): Promise<ProjectSummary[]> {
  return (await loadAllProjects(api)).slice(0, SHOWN);
}

/**
 * Makes the editor open this project: it reads the same key (core/shared/project-session.ts).
 * @param userId
 * @param project
 * @param given localStorage by default.
 */
export function rememberProject(
  userId: string,
  project: Pick<ProjectSummary, "id" | "language">,
  given?: Pick<Storage, "setItem">,
): void {
  try {
    // Read lazily: a blocked localStorage throws from the getter itself
    const storage = given ?? globalThis.localStorage;
    storage.setItem(`mcide:project:${project.language}:${userId}`, String(project.id));
  } catch {
    // Storage is off: the editor opens without the project chosen
  }
}
