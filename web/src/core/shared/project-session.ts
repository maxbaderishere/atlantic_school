// The project open in an editor page, without the DOM: which saved project it is, whether the work
// has changed since it was saved, saving (also by itself, a moment after a change), opening,
// starting a new one. project-panel.js draws it; the page supplies a ProjectAdapter.
//
// "Changed" compares the work as JSON with the last saved JSON, so opening a project, undoing a
// change or events that change nothing do not count. A new project has no id until the student
// names it; only a named project saves by itself. The open project's id is remembered per user
// and language in localStorage, so a reload opens it again. The session keeps the project's revision:
// a save from another tab in between makes this one's save fail with "project_changed".

import type { ProjectLanguage, ProjectsApi } from "./projects-api.ts";

/** What a page gives: how to turn its editor into a project's data and back. */
export interface ProjectAdapter {
  language: ProjectLanguage;
  /** The data of the work in the editor (an envelope with format and version). */
  save: () => object;
  /** Shows a saved project; throws when it cannot read the data. */
  open: (data: object) => void;
  /** Starts a new program. */
  reset: () => void;
  /** Calls the listener when the student changes the work; returns what stops it. */
  onChange: (listener: () => void) => () => void;
}

export type SaveStatus = "saved" | "changed" | "saving" | "error";

interface OpenProject {
  id: number;
  name: string;
}

export interface ProjectState {
  /** Null for work that was never saved. */
  project: OpenProject | null;
  status: SaveStatus;
  /** Why the last save failed. */
  error: Error | null;
}

/** The timer of the autosave: setTimeout and clearTimeout, or a test's own. */
export interface Timer {
  set(listener: () => void, delay: number): unknown;
  clear(handle: unknown): void;
}

export interface ProjectSessionOptions {
  adapter: ProjectAdapter;
  api: ProjectsApi;
  /** Whose projects: the remembered project is per user. */
  userId: string;
  /** localStorage by default. */
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem">;
  /** The state changed. */
  onState?: (state: ProjectState) => void;
  autosaveDelay?: number;
  timer?: Timer;
}

/** Thrown by save() when the work has no project yet: the page asks for a name and calls saveAs(). */
export class NeedsNameError extends Error {
  constructor() {
    super("The project has no name yet");
  }
}

export const AUTOSAVE_DELAY_MS = 2000;

/**
 * @param options
 */
export function createProjectSession({
  adapter,
  api,
  userId,
  storage: givenStorage,
  onState = () => {},
  autosaveDelay = AUTOSAVE_DELAY_MS,
  // A browser's setTimeout cannot be called as a method of another object (Illegal invocation).
  timer = {
    set: (listener, delay) => setTimeout(listener, delay),
    clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  },
}: ProjectSessionOptions) {
  // Taken lazily, inside try: a blocked localStorage throws from the getter itself.
  const storage = () => givenStorage ?? globalThis.localStorage;
  const rememberKey = `mcide:project:${adapter.language}:${userId}`;
  let project: OpenProject | null = null;
  /** Revision of the open project the work was saved or opened at; sent with the next save. */
  let revision = 0;
  /** The work as JSON when it was last saved or opened; null: never. */
  let savedJson: string | null = null;
  let saving = false;
  let error: Error | null = null;
  let inFlight: Promise<void> | null = null;
  let autosaveTimer: unknown = null;
  let leaving = false;
  /** createFrom is under way: changes of the editor must not be autosaved. */
  let creating = false;
  /** The JSON createFrom sent to create(): while it waits, this is what counts as saved. */
  let sentJson: string | null = null;
  /** The createFrom under way; saves and opens wait for it. */
  let creation: Promise<void> | null = null;
  /** The end of the queue of open, newProject, saveAs and createFrom: each waits for the one before. */
  let queueTail: Promise<void> = Promise.resolve();
  let disposed = false;
  let unsubscribe: (() => void) | null = null;

  const currentJson = () => JSON.stringify(adapter.save());
  const isChanged = () => currentJson() !== (creating ? sentJson : savedJson);

  const state = (): ProjectState => ({
    project: project && { ...project },
    status: saving ? "saving" : error ? "error" : isChanged() ? "changed" : "saved",
    error,
  });
  const report = () => {
    if (!disposed) {
      onState(state());
    }
  };

  const remember = () => {
    try {
      if (project) {
        storage().setItem(rememberKey, String(project.id));
      } else {
        storage().removeItem(rememberKey);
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
  const settle = (next: { id: number; name: string; revision?: number } | null) => {
    cancelAutosave();
    project = next && { id: next.id, name: next.name };
    revision = next?.revision ?? 0;
    savedJson = currentJson();
    error = null;
    remember();
    report();
  };

  /** Waits until no save is under way, also when one fails. */
  const idleSaves = async () => {
    while (inFlight) {
      await inFlight.catch(() => {});
    }
  };

  /** Waits until neither a save nor a createFrom is under way, also when one fails. */
  const idle = async () => {
    while (inFlight || creation) {
      await (inFlight ?? creation)?.catch(() => {});
    }
  };

  /**
   * Saves the work into the open project; nothing to do when it has not changed.
   * @throws {NeedsNameError} The work has no project yet.
   * @throws {ProjectsApiError}
   */
  async function save() {
    cancelAutosave();
    await idle();
    return saveOpen();
  }

  /** save() without waiting for a createFrom: createFrom itself uses it to save the old project. */
  async function saveOpen() {
    cancelAutosave();
    await idleSaves();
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
        const saved = await api.update(id, { data: JSON.parse(json) as object, revision });
        if (project?.id === id) {
          savedJson = json;
          revision = saved.revision;
        }
        error = null;
      } catch (err) {
        error = err as Error;
        throw err;
      } finally {
        saving = false;
        inFlight = null;
        report();
      }
    })();
    return inFlight;
  }

  /**
   * Runs a change of the open project after the ones queued before it. Its body must not call
   * what is queued itself, nor idle() (a createFrom behind it would be waited for): it uses
   * idleSaves() and saveOpen().
   */
  function enqueue<T>(body: () => Promise<T>): Promise<T> {
    const run = queueTail.then(body);
    queueTail = run.then(
      () => {},
      () => {},
    );
    return run;
  }

  /** Saves the work and the changes so far, when it is a named project; never throws. */
  async function flush() {
    await idle(); // a createFrom under way changes the open project and the work
    if (project) {
      await save().catch(() => {});
    }
  }

  /** The first step of a queued change: save the open project, if it is a named one; never throws. */
  async function saveBefore() {
    cancelAutosave();
    await idleSaves();
    if (project) {
      await saveOpen().catch(() => {});
    }
  }

  function scheduleAutosave() {
    autosaveTimer = timer.set(() => {
      autosaveTimer = null;
      save().catch(() => {});
    }, autosaveDelay);
  }

  return {
    state,

    /** Reopens the project of the last visit, if there is one; else the work in the editor is new. */
    async start() {
      unsubscribe = adapter.onChange(() => {
        report();
        cancelAutosave();
        if (project && !leaving && !creating) {
          scheduleAutosave();
        }
      });
      let id: number | null = null;
      try {
        id = Number(storage().getItem(rememberKey)) || null;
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

    /** The page is gone: stop listening to the editor and saving by itself. */
    dispose() {
      disposed = true;
      unsubscribe?.();
      unsubscribe = null;
      cancelAutosave();
    },

    /**
     * Saves the work as a new project with this name; it becomes the open project.
     * @param name
     * @throws {ProjectsApiError} For example code "name_taken".
     */
    saveAs(name: string) {
      cancelAutosave();
      return enqueue(async () => {
        cancelAutosave();
        await idleSaves();
        const json = currentJson();
        const created = await api.create(name, JSON.parse(json) as object);
        settle(created);
        savedJson = json; // what was sent, even if the student changed something since
        report();
      });
    },

    /**
     * @param id
     * @param name
     */
    async rename(id: number, name: string) {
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
     * @param id
     * @throws {ProjectsApiError | Error} Not found, or the data cannot be read: the work in the
     *   editor stays.
     */
    open(id: number) {
      return enqueue(async () => {
        await saveBefore();
        const saved = await api.get(id);
        adapter.open(saved.data);
        settle(saved);
      });
    },

    /** Saves the open project and starts a new, unnamed one. */
    newProject() {
      return enqueue(async () => {
        await saveBefore();
        adapter.reset();
        settle(null);
      });
    },

    /**
     * Saves the open project, shows the given data (or a new program when null) and saves it as a
     * new project with this name, which becomes the open one. Made for the project of a lesson
     * (docs/PLAN_lessons.md): the lesson's starter program must not land in the previous project.
     * @param name
     * @param data
     * @throws {Error} The data cannot be read: the work and the project stay. When the project
     *   cannot be created, the work is new and unnamed.
     */
    async createFrom(name: string, data: object | null) {
      // `creation` is set before the first await, so every save, open and createFrom that comes
      // later waits for this one; it is cleared only by this call's own promise, once it settles,
      // also when the data cannot be read (otherwise idle() would wait for it forever).
      const run = enqueue(async () => {
        await saveBefore(); // not flush(): it would wait for this very createFrom
        creating = true; // the editor's changes belong to the new project: no autosave into the old one
        try {
          if (data) {
            adapter.open(data);
          } else {
            adapter.reset();
          }
          const json = currentJson();
          sentJson = json;
          try {
            const created = await api.create(name, JSON.parse(json) as object);
            settle(created);
          } catch (err) {
            settle(null);
            throw err;
          } finally {
            savedJson = json; // what was sent, even if the student changed something since
          }
        } finally {
          creating = false;
          sentJson = null;
        }
      });
      creation = run;
      const clear = () => {
        if (creation === run) {
          creation = null;
        }
      };
      run.then(clear, clear);
      try {
        await run;
      } finally {
        if (project && !leaving && !disposed && isChanged()) {
          cancelAutosave();
          scheduleAutosave();
        }
        report();
      }
    },

    /**
     * Deletes a project. When it is the open one, the work stays in the editor as new, unsaved work.
     * @param id
     */
    async remove(id: number) {
      await api.remove(id);
      if (project?.id === id) {
        cancelAutosave();
        project = null;
        savedJson = null;
        remember();
        report();
      }
    },

    list: () => api.list(adapter.language),

    /** @returns Changes that saving would keep, or work that was never saved. */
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

export type ProjectSession = ReturnType<typeof createProjectSession>;
