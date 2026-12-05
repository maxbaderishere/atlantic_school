// A McConstructor project: the workspace in Blockly's JSON serialization, in a versioned envelope.
//
// A project is plain JSON that does not depend on the interface language (block types, field
// values, variable names). The server keeps it as the `data` of a project (shared/project-session.ts,
// /api/projects); the Python of the blocks is not kept, it is generated again. The draft store here
// keeps the workspace across a language switch (the page reloads). readProject() is where an older
// `version` will be upgraded: a saved project may be years older than the page.

import type * as BlocklyModule from "blockly";
import type { BlocklyJson } from "./define.ts";

export const PROJECT_FORMAT = "mcconstructor" as const;
export const PROJECT_VERSION = 1;

export interface Project {
  format: typeof PROJECT_FORMAT;
  version: number;
  /** Blockly.serialization.workspaces.save() of the workspace. */
  workspace: BlocklyJson;
}

/** Where projects are kept. */
export interface ProjectStore {
  /** The project, or null when there is none. */
  load: () => Promise<Project | null>;
  save: (project: Project) => Promise<void>;
}

export class ProjectError extends Error {}

/** The project of a workspace. */
export function toProject(Blockly: typeof BlocklyModule, workspace: BlocklyModule.Workspace): Project {
  return {
    format: PROJECT_FORMAT,
    version: PROJECT_VERSION,
    workspace: Blockly.serialization.workspaces.save(workspace),
  };
}

/**
 * Checks a project read from a store and brings it to the current version.
 * @throws {ProjectError} Not a McConstructor project, or one from a newer version of the page.
 */
export function readProject(value: unknown): Project {
  if (!value || typeof value !== "object") {
    throw new ProjectError("Not a McConstructor project");
  }
  const project = value as { format?: unknown; version?: unknown; workspace?: unknown };
  if (project.format !== PROJECT_FORMAT) {
    throw new ProjectError("Not a McConstructor project");
  }
  if (
    !Number.isInteger(project.version) ||
    (project.version as number) < 1 ||
    (project.version as number) > PROJECT_VERSION
  ) {
    throw new ProjectError(`Unsupported project version: ${String(project.version)}`);
  }
  if (!project.workspace || typeof project.workspace !== "object") {
    throw new ProjectError("The project has no workspace");
  }
  return value as Project;
}

/**
 * The draft of this tab: kept in sessionStorage across one page reload. load() takes it out,
 * so a later reload starts clean.
 * @param storage sessionStorage by default.
 */
export function createDraftStore(
  storage: Pick<Storage, "getItem" | "setItem" | "removeItem"> = globalThis.sessionStorage,
  key = "mcconstructor:draft",
): ProjectStore {
  return {
    load() {
      return new Promise((resolve) => {
        const text = storage.getItem(key);
        storage.removeItem(key);
        if (!text) {
          resolve(null);
          return;
        }
        try {
          resolve(readProject(JSON.parse(text)));
        } catch {
          resolve(null); // a broken draft is not worth stopping the page
        }
      });
    },
    save(project) {
      return new Promise((resolve) => {
        storage.setItem(key, JSON.stringify(readProject(project)));
        resolve();
      });
    },
  };
}
