// The project open in an editor page, without the DOM: which saved project it is, whether the work
// has changed since it was saved, saving (also by itself, a moment after a change), opening,
// starting a new one. project-panel.js draws it; the page supplies a ProjectAdapter.
//
// "Changed" compares the work as JSON with the last saved JSON, so opening a project, undoing a
// change or events that change nothing do not count. A new project has no id until the student
// names it; only a named project saves by itself. The open project's id is remembered per user
// and language in localStorage, so a reload opens it again. The session keeps the project's revision:
// a save from another tab in between makes this one's save fail with "project_changed".

/**
 * What a page gives: how to turn its editor into a project's data and back.
 * @typedef {object} ProjectAdapter
 * @property {import("./projects-api.js").ProjectLanguage} language
 * @property {() => object} save The data of the work in the editor (an envelope with format and version).
 * @property {(data: object) => void} open Shows a saved project; throws when it cannot read the data.
 * @property {() => void} reset Starts a new program.
 * @property {(listener: () => void) => void} onChange Calls the listener when the student changes the work.
 */

/**
 * @typedef {"saved" | "changed" | "saving" | "error"} SaveStatus
 * @typedef {object} ProjectState
 * @property {{ id: number, name: string } | null} project Null for work that was never saved.
 * @property {SaveStatus} status
 * @property {Error | null} error Why the last save failed.
 */

/** Thrown by save() when the work has no project yet: the page asks for a name and calls saveAs(). */
export class NeedsNameError extends Error {
  constructor() {
    super("The project has no name yet");
  }
}

export const AUTOSAVE_DELAY_MS = 2000;

/**
 * @param {object} options
 * @param {ProjectAdapter} options.adapter
 * @param {import("./projects-api.js").ProjectsApi} options.api
 * @param {string} options.userId Whose projects: the remembered project is per user.
 * @param {Pick<Storage, "getItem" | "setItem" | "removeItem">} [options.storage] localStorage by default.
 * @param {(state: ProjectState) => void} [options.onState] The state changed.
 * @param {number} [options.autosaveDelay]
 * @param {{ set: typeof setTimeout, clear: typeof clearTimeout }} [options.timer]
 */
export function createProjectSession({
  adapter, api, userId, storage = globalThis.localStorage, onState = () => {},
  autosaveDelay = AUTOSAVE_DELAY_MS, timer = { set: setTimeout, clear: clearTimeout },
}) {
  const rememberKey = `mcide:project:${adapter.language}:${userId}`;
  /** @type {{ id: number, name: string } | null} */
  let project = null;
  /** Revision of the open project the work was saved or opened at; sent with the next save. */
  let revision = 0;
  /** @type {string | null} The work as JSON when it was last saved or opened; null: never. */
  let savedJson = null;
  let saving = false;
  /** @type {Error | null} */
  let error = null;
  /** @type {Promise<void> | null} */
  let inFlight = null;
  let autosaveTimer = null;
  let leaving = false;

  const currentJson = () => JSON.stringify(adapter.save());
  const isChanged = () => currentJson() !== savedJson;

  /** @returns {ProjectState} */
  const state = () => ({
    project: project && { ...project },
    status: saving ? "saving" : error ? "error" : isChanged() ? "changed" : "saved",
    error,
  });
  const report = () => onState(state());

  const remember = () => {
    try {
      if (project) {
        storage.setItem(rememberKey, String(project.id));
      } else {
        storage.removeItem(rememberKey);
      }
    } catch {
      // storage is off: the project is just not reopened after a reload
    }
  };

  const cancelAutosave = () => {
    if (autosaveTimer !== null) {
      timer.clear(autosaveTimer);
      autosaveTimer = null;
    }
  };

  /** The work is now what was saved or opened, under this project. */
  const settle = (next) => {
    cancelAutosave();
    project = next && { id: next.id, name: next.name };
    revision = next?.revision ?? 0;
    savedJson = currentJson();
    error = null;
    remember();
    report();
  };

  /** Waits until no save is under way, also when one fails. */
  const idle = async () => {
    while (inFlight) {
      await inFlight.catch(() => {});
    }
  };

  /**
   * Saves the work into the open project; nothing to do when it has not changed.
   * @throws {NeedsNameError} The work has no project yet.
   * @throws {import("./projects-api.js").ProjectsApiError}
   */
  async function save() {
    cancelAutosave();
    await idle();
    if (!project) {
      throw new NeedsNameError();
    }
    const json = currentJson();
    if (json === savedJson) {
      error = null;
      report();
      return;
    }
    const { id } = project;
    saving = true;
    report();
    inFlight = (async () => {
      try {
        const saved = await api.update(id, { data: JSON.parse(json), revision });
        if (project?.id === id) {
          savedJson = json;
          revision = saved.revision;
        }
        error = null;
      } catch (err) {
        error = err;
        throw err;
      } finally {
        saving = false;
        inFlight = null;
        report();
      }
    })();
    return inFlight;
  }

  /** Saves the work and the changes so far, when it is a named project; never throws. */
  async function flush() {
    if (project) {
      await save().catch(() => {});
    }
  }

  return {
    state,

    /** Reopens the project of the last visit, if there is one; else the work in the editor is new. */
    async start() {
      adapter.onChange(() => {
        report();
        cancelAutosave();
        if (project && !leaving) {
          autosaveTimer = timer.set(() => {
            autosaveTimer = null;
            save().catch(() => {});
          }, autosaveDelay);
        }
      });
      let id = null;
      try {
        id = Number(storage.getItem(rememberKey)) || null;
      } catch {
        // storage is off
      }
      if (id !== null) {
        try {
          const saved = await api.get(id);
          adapter.open(saved.data);
          settle(saved);
          return;
        } catch {
          // deleted, unreadable or the server is away: start with the work in the editor
        }
      }
      settle(null);
    },

    save,

    /**
     * Saves the work as a new project with this name; it becomes the open project.
     * @param {string} name
     * @throws {import("./projects-api.js").ProjectsApiError} For example code "name_taken".
     */
    async saveAs(name) {
      cancelAutosave();
      await idle();
      const json = currentJson();
      const created = await api.create(name, JSON.parse(json));
      settle(created);
      savedJson = json; // what was sent, even if the student changed something since
      report();
    },

    /**
     * @param {number} id
     * @param {string} name
     */
    async rename(id, name) {
      await idle(); // a save under way must not be overtaken: it carries the old revision
      const renamed = await api.update(id, { name });
      if (project?.id === id) {
        project = { id, name: renamed.name };
        revision = renamed.revision;
        report();
      }
    },

    /**
     * Saves the open project and opens another. The page asks first when unsaved work would be
     * lost (hasUnsavedWork()).
     * @param {number} id
     * @throws {import("./projects-api.js").ProjectsApiError | Error} Not found, or the data cannot
     *   be read: the work in the editor stays.
     */
    async open(id) {
      await flush();
      const saved = await api.get(id);
      adapter.open(saved.data);
      settle(saved);
    },

    /** Saves the open project and starts a new, unnamed one. */
    async newProject() {
      await flush();
      adapter.reset();
      settle(null);
    },

    /**
     * Deletes a project. When it is the open one, the work stays in the editor as new, unsaved work.
     * @param {number} id
     */
    async remove(id) {
      await api.remove(id);
      if (project?.id === id) {
        cancelAutosave();
        project = null;
        savedJson = null;
        remember();
        report();
      }
    },

    /** @returns {Promise<import("./projects-api.js").ProjectSummary[]>} */
    list: () => api.list(adapter.language),

    /** @returns {boolean} Changes that saving would keep, or work that was never saved. */
    hasUnsavedWork: () => !leaving && (saving || isChanged()),

    /**
     * The page reloads in another language and keeps the work as a draft itself: save the open
     * project, and stop warning about leaving. When the save fails, the project is not reopened
     * after the reload, so the draft is not replaced by the older saved version.
     */
    async beforeReload() {
      await flush();
      if (project && isChanged()) {
        project = null;
        remember();
      }
      leaving = true;
      cancelAutosave();
    },
  };
}

/** @typedef {ReturnType<typeof createProjectSession>} ProjectSession */
