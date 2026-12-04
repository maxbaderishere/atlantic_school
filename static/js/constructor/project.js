// A McConstructor project: the workspace in Blockly's JSON serialization, in a versioned envelope.
//
// A project is plain JSON that does not depend on the interface language (block types, field
// values, variable names). The server keeps it as the `data` of a project (shared/project-session.js,
// /api/projects); the Python of the blocks is not kept, it is generated again. The draft store here
// keeps the workspace across a language switch (the page reloads). readProject() is where an older
// `version` will be upgraded: a saved project may be years older than the page.

export const PROJECT_FORMAT = "mcconstructor";
export const PROJECT_VERSION = 1;

/**
 * @typedef {object} Project
 * @property {typeof PROJECT_FORMAT} format
 * @property {number} version
 * @property {object} workspace Blockly.serialization.workspaces.save() of the workspace.
 */

/**
 * @typedef {object} ProjectStore Where projects are kept.
 * @property {() => Promise<Project | null>} load The project, or null when there is none.
 * @property {(project: Project) => Promise<void>} save
 */

export class ProjectError extends Error {}

/**
 * The project of a workspace.
 * @param {any} Blockly
 * @param {any} workspace
 * @returns {Project}
 */
export function toProject(Blockly, workspace) {
  return {
    format: PROJECT_FORMAT,
    version: PROJECT_VERSION,
    workspace: Blockly.serialization.workspaces.save(workspace),
  };
}

/**
 * Checks a project read from a store and brings it to the current version.
 * @param {unknown} value
 * @returns {Project}
 * @throws {ProjectError} Not a McConstructor project, or one from a newer version of the page.
 */
export function readProject(value) {
  if (!value || typeof value !== "object" || value.format !== PROJECT_FORMAT) {
    throw new ProjectError("Not a McConstructor project");
  }
  if (!Number.isInteger(value.version) || value.version < 1 || value.version > PROJECT_VERSION) {
    throw new ProjectError(`Unsupported project version: ${value.version}`);
  }
  if (!value.workspace || typeof value.workspace !== "object") {
    throw new ProjectError("The project has no workspace");
  }
  return /** @type {Project} */ (value);
}

/**
 * The draft of this tab: kept in sessionStorage across one page reload. load() takes it out,
 * so a later reload starts clean.
 * @param {Pick<Storage, "getItem" | "setItem" | "removeItem">} [storage] sessionStorage by default.
 * @param {string} [key]
 * @returns {ProjectStore}
 */
export function createDraftStore(storage = globalThis.sessionStorage, key = "mcconstructor:draft") {
  return {
    async load() {
      const text = storage.getItem(key);
      storage.removeItem(key);
      if (!text) {
        return null;
      }
      try {
        return readProject(JSON.parse(text));
      } catch {
        return null; // a broken draft is not worth stopping the page
      }
    },
    async save(project) {
      storage.setItem(key, JSON.stringify(readProject(project)));
    },
  };
}
