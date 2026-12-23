// Progress kept on this computer and on the server. The screen reads the computer's copy and the
// server catches up: done steps and opened hints are only ever added, on both sides.

import type { LessonRecord, LessonRecordUpload, ProgressApi } from "../progress-api.ts";
import type { LessonProgress, LessonProgressStore } from "./progress.ts";

/** The server takes no more lessons in one request. */
const BATCH = 100;
/** How long a page waits for the first answer of the server before it goes on without it. */
const FIRST_SYNC_WAIT_MS = 5000;
/** Answers that the same request would get again: nothing more is sent until the next opening. */
const HOPELESS = new Set([401, 409, 422]);

// The server's rules for what it takes; a record that breaks them would refuse the whole batch.
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MAX_ID_LENGTH = 64;
const MAX_HINTS = 50;
const MAX_PROJECT_ID = 2 ** 31 - 1;

export interface SyncedProgressStore extends LessonProgressStore {
  /**
   * Begins to talk to the server; calling it again sends nothing twice.
   * @returns Stops listening for the connection to come back.
   */
  start(): () => void;
  /** Settles after the first attempt, successful or not, and no later than 5 s after `start`. */
  readonly firstSync: Promise<void>;
  /** The project of the lesson the server knew at the first sync; `load` prefers this computer's own. */
  serverProject(lessonId: string): number | null;
  /** Calls `listener` when progress from the server changed what `load` answers. */
  subscribe(listener: () => void): () => void;
}

const isId = (id: string): boolean => id.length <= MAX_ID_LENGTH && ID.test(id);

/** Both together: all done steps, the bigger number of hints, the first project that is known. */
function unite(first: LessonProgress, second: LessonProgress): LessonProgress {
  const hints = new Map(Object.entries(first.hints));
  for (const [step, count] of Object.entries(second.hints)) {
    hints.set(step, Math.max(count, hints.get(step) ?? 0));
  }
  return {
    done: [...new Set([...first.done, ...second.done])],
    hints: Object.fromEntries(hints),
    projectId: first.projectId ?? second.projectId,
  };
}

const fromRecord = (record: LessonRecord): LessonProgress => ({
  done: record.done,
  hints: record.hints,
  projectId: record.project_id,
});

function toRecord(lessonId: string, progress: LessonProgress): LessonRecordUpload {
  const { projectId } = progress;
  return {
    lesson_id: lessonId,
    done: progress.done.filter(isId),
    hints: Object.fromEntries(
      Object.entries(progress.hints)
        .filter(([step]) => isId(step))
        .map(([step, count]) => [step, Math.min(MAX_HINTS, Math.max(0, Math.trunc(count)))]),
    ),
    project_id:
      projectId !== null && Number.isInteger(projectId) && projectId > 0 && projectId <= MAX_PROJECT_ID
        ? projectId
        : null,
  };
}

/** Whether this computer has something of the lesson that the server does not. */
function serverLacks(mine: LessonRecordUpload, theirs: LessonRecord | undefined): boolean {
  const done = new Set(theirs?.done);
  const hints = new Map(Object.entries(theirs?.hints ?? {}));
  return (
    mine.done.some((step) => !done.has(step)) ||
    Object.entries(mine.hints).some(([step, count]) => count > (hints.get(step) ?? 0)) ||
    (mine.project_id !== null && (theirs?.project_id ?? null) === null)
  );
}

/** Adds the server's records to what is here; the project of this computer stays. */
function takeIn(local: LessonProgressStore, records: LessonRecord[]): void {
  for (const record of records) {
    const mine = local.load(record.lesson_id);
    const both = unite(mine, fromRecord(record));
    const isNew =
      both.done.length !== mine.done.length ||
      both.projectId !== mine.projectId ||
      Object.entries(both.hints).some(([step, count]) => mine.hints[step] !== count);
    if (isNew) local.save(record.lesson_id, both);
  }
}

async function send(api: ProgressApi, records: LessonRecordUpload[]): Promise<LessonRecord[]> {
  let answer: LessonRecord[] = [];
  for (let from = 0; from < records.length; from += BATCH) {
    answer = await api.merge(records.slice(from, from + BATCH));
  }
  return answer;
}

/**
 * Reads the server's progress into `local` and sends back what the server lacks.
 * @returns The server's records afterwards.
 * @throws {PanelApiError} The server could not be asked; what was already read stays in `local`.
 */
export async function syncProgress(api: ProgressApi, local: LessonProgressStore): Promise<LessonRecord[]> {
  const server = await api.all();
  takeIn(local, server);
  const theirs = new Map(server.map((record) => [record.lesson_id, record]));
  const lacking = local
    .lessonIds()
    .filter(isId)
    .map((id) => toRecord(id, local.load(id)))
    .filter((mine) => serverLacks(mine, theirs.get(mine.lesson_id)));
  if (lacking.length === 0) return server;
  const merged = await send(api, lacking);
  takeIn(local, merged);
  return merged;
}

/** `local` that also follows the server: saves go there in the background, one request at a time. */
export function createSyncedProgressStore(api: ProgressApi, local: LessonProgressStore): SyncedProgressStore {
  // Held here too: `local` may be unable to keep anything (a blocked localStorage).
  const held = new Map<string, LessonProgress>();
  let changed = false;
  const mirror: LessonProgressStore = {
    ...local,
    load(lessonId) {
      const mine = held.get(lessonId);
      const kept = local.load(lessonId);
      return mine === undefined ? kept : unite(mine, kept);
    },
    save(lessonId, progress) {
      held.set(lessonId, progress);
      local.save(lessonId, progress);
    },
    projectIds: () => [
      ...new Set([
        ...local.projectIds(),
        ...[...held.values()].map((progress) => progress.projectId).filter((id): id is number => id !== null),
      ]),
    ],
    lessonIds: () => [...new Set([...local.lessonIds(), ...held.keys()])],
  };
  // What comes from the server goes through here, so that listeners hear of it.
  const incoming: LessonProgressStore = {
    ...mirror,
    save(lessonId, progress) {
      changed = true;
      mirror.save(lessonId, progress);
    },
  };

  /** Read before anything of this computer is sent: that would replace the projects there. */
  const serverProjects = new Map<string, number>();
  const watched: ProgressApi = {
    ...api,
    async all() {
      const records = await api.all();
      for (const { lesson_id, project_id } of records) {
        if (project_id !== null) serverProjects.set(lesson_id, project_id);
      }
      return records;
    },
  };

  const listeners = new Set<() => void>();
  const announce = (): void => {
    if (!changed) return;
    changed = false;
    listeners.forEach((listener) => listener());
  };

  /** Lessons saved here since they were last sent. */
  const unsent = new Set<string>();
  let started = false;
  let running = false;
  /** Something asked for a request while one was on its way. */
  let again = false;
  let isSynced = false;
  let isRefused = false;

  let settle: () => void = () => {};
  const firstSync = new Promise<void>((resolve) => {
    settle = resolve;
  });
  let deadline: ReturnType<typeof setTimeout> | undefined;

  async function catchUp(): Promise<void> {
    if (!isSynced) {
      // The full sync sends everything saved so far; what is saved during it stays in `unsent`.
      const covered = [...unsent];
      unsent.clear();
      try {
        await syncProgress(watched, incoming);
      } catch (err) {
        covered.forEach((id) => unsent.add(id));
        throw err;
      }
      isSynced = true;
      announce();
    }
    while (unsent.size > 0) {
      const ids = [...unsent].slice(0, BATCH);
      ids.forEach((id) => unsent.delete(id));
      try {
        takeIn(incoming, await api.merge(ids.map((id) => toRecord(id, mirror.load(id)))));
      } catch (err) {
        ids.forEach((id) => unsent.add(id));
        throw err;
      }
      announce();
    }
  }

  function push(): void {
    if (!started || isRefused) return;
    if (running) {
      again = true;
      return;
    }
    running = true;
    again = false;
    let failed = false;
    void catchUp()
      .catch((err: unknown) => {
        failed = true;
        isRefused = HOPELESS.has((err as { status?: number } | null)?.status ?? 0);
      })
      .finally(() => {
        running = false;
        announce(); // a sync that failed half way may still have brought something
        clearTimeout(deadline);
        settle();
        if (failed && again) push();
      });
  }

  return {
    load: (lessonId) => mirror.load(lessonId),
    loadFreeProject: (language) => local.loadFreeProject(language),
    saveFreeProject: (language, value) => local.saveFreeProject(language, value),
    projectIds: () => mirror.projectIds(),
    lessonIds: () => mirror.lessonIds(),
    save(lessonId, progress) {
      mirror.save(lessonId, progress);
      if (isId(lessonId)) unsent.add(lessonId);
      push();
    },
    start() {
      if (!started) {
        started = true;
        deadline = setTimeout(settle, FIRST_SYNC_WAIT_MS);
      }
      window.addEventListener("online", push);
      if (!running) push();
      return () => window.removeEventListener("online", push);
    },
    firstSync,
    serverProject: (lessonId) => serverProjects.get(lessonId) ?? null,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
