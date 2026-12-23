import { afterEach, describe, expect, it, vi } from "vitest";

import { createSyncedProgressStore, syncProgress } from "../../../src/core/lessons/progress-sync.ts";
import { createLocalProgressStore, EMPTY_PROGRESS } from "../../../src/core/lessons/progress.ts";
import type { LessonRecord, LessonRecordUpload } from "../../../src/core/progress-api.ts";
import { PanelApiError } from "../../../src/core/shared/panel-api.ts";
import { memoryStorage } from "../../components/fake-projects.ts";

function record(lessonId: string, done: string[] = [], rest: Partial<LessonRecord> = {}): LessonRecord {
  return {
    lesson_id: lessonId,
    done,
    hints: {},
    project_id: null,
    updated_at: "2026-12-23T10:00:00Z",
    ...rest,
  };
}

/** The server of the contract: it unites what is sent with what it has. */
function fakeServer(initial: LessonRecord[] = []) {
  const records = new Map(initial.map((item) => [item.lesson_id, item]));
  const sent: LessonRecordUpload[][] = [];
  const list = () => [...records.values()].map((item) => ({ ...item }));
  /** Set to make the next requests fail with this status. */
  const state = { failWith: null as number | null, hold: null as Promise<void> | null, open: 0, most: 0 };
  async function answer<T>(give: () => T): Promise<T> {
    state.open += 1;
    state.most = Math.max(state.most, state.open);
    try {
      await state.hold;
      if (state.failWith !== null) throw new PanelApiError(state.failWith, null, "no");
      return give();
    } finally {
      state.open -= 1;
    }
  }
  const api = {
    all: vi.fn(() => answer(list)),
    merge: vi.fn((lessons: LessonRecordUpload[]) =>
      answer(() => {
        sent.push(lessons);
        for (const lesson of lessons) {
          const old = records.get(lesson.lesson_id);
          const hints = { ...old?.hints };
          for (const [step, count] of Object.entries(lesson.hints))
            hints[step] = Math.max(count, hints[step] ?? 0);
          records.set(
            lesson.lesson_id,
            record(lesson.lesson_id, [...new Set([...(old?.done ?? []), ...lesson.done])], {
              hints,
              project_id: lesson.project_id ?? old?.project_id ?? null,
            }),
          );
        }
        return list();
      }),
    ),
  };
  return { api, records, sent, state };
}

const local = () => createLocalProgressStore("user-1", memoryStorage());
const progress = (done: string[], projectId: number | null = null) => ({ done, hints: {}, projectId });

/** Lets every pending answer of the fake server arrive. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const stops: (() => void)[] = [];
function started(...args: Parameters<typeof createSyncedProgressStore>) {
  const store = createSyncedProgressStore(...args);
  stops.push(store.start());
  return store;
}

afterEach(() => {
  stops.splice(0).forEach((stop) => stop());
  vi.useRealTimers();
});

describe("syncProgress", () => {
  it("unites both sides, keeping the bigger hint and this computer's project", async () => {
    const server = fakeServer([
      record("beacon", ["once"], { hints: { once: 1, more: 3 }, project_id: 5 }),
      record("orchestra", ["tone"], { project_id: 6 }),
    ]);
    const store = local();
    store.save("beacon", { done: ["intro"], hints: { once: 2 }, projectId: 9 });

    const records = await syncProgress(server.api, store);

    expect(store.load("beacon")).toEqual({
      done: ["intro", "once"],
      hints: { once: 2, more: 3 },
      projectId: 9,
    });
    expect(store.load("orchestra")).toEqual(progress(["tone"], 6));
    expect(server.sent).toEqual([
      [{ lesson_id: "beacon", done: ["intro", "once"], hints: { once: 2, more: 3 }, project_id: 9 }],
    ]);
    expect(records.find((item) => item.lesson_id === "beacon")?.done).toEqual(["once", "intro"]);
  });

  it("sends nothing when the server has it all", async () => {
    const server = fakeServer([record("beacon", ["once"], { project_id: 5 })]);
    const store = local();
    store.save("beacon", progress(["once"], 8));

    expect(await syncProgress(server.api, store)).toEqual([...server.records.values()]);
    expect(server.api.merge).not.toHaveBeenCalled();
  });

  it("sends more than 100 lessons in parts", async () => {
    const server = fakeServer();
    const store = local();
    for (let number = 0; number < 150; number++) store.save(`lesson-${number}`, progress(["a"]));

    const records = await syncProgress(server.api, store);

    expect(server.sent.map((part) => part.length)).toEqual([100, 50]);
    expect(records).toHaveLength(150);
  });

  it("leaves out what the server would refuse", async () => {
    const server = fakeServer();
    const store = local();
    store.save("Bad Lesson", progress(["a"]));
    store.save("beacon", { done: ["once", "Bad Step"], hints: { once: 70 }, projectId: -1 });

    await syncProgress(server.api, store);

    expect(server.sent).toEqual([
      [{ lesson_id: "beacon", done: ["once"], hints: { once: 50 }, project_id: null }],
    ]);
  });
});

describe("createSyncedProgressStore", () => {
  it("brings the server's progress and tells the listeners", async () => {
    const server = fakeServer([record("beacon", ["once"])]);
    const storage = local();
    const store = createSyncedProgressStore(server.api, storage);
    const listener = vi.fn();
    store.subscribe(listener);

    stops.push(store.start());
    await store.firstSync;

    expect(store.load("beacon")).toEqual(progress(["once"]));
    expect(storage.load("beacon")).toEqual(progress(["once"]));
    expect(listener).toHaveBeenCalledOnce();
  });

  it("keeps one request on its way and sends what was saved meanwhile with the next", async () => {
    const server = fakeServer();
    const store = started(server.api, local());
    await store.firstSync;
    let release = () => {};
    server.state.hold = new Promise((resolve) => (release = resolve));

    store.save("beacon", progress(["a"]));
    store.save("beacon", progress(["a", "b"]));
    store.save("orchestra", progress(["c"]));
    server.state.hold = null;
    release();
    await settle();

    expect(server.state.most).toBe(1);
    expect(server.sent.map((part) => part.map((item) => item.lesson_id))).toEqual([
      ["beacon"],
      ["beacon", "orchestra"],
    ]);
    expect(server.records.get("beacon")?.done).toEqual(["a", "b"]);
  });

  it("sends what failed with the next save and when the connection is back", async () => {
    const server = fakeServer();
    server.state.failWith = 0;
    const store = started(server.api, local());
    store.save("beacon", progress(["a"]));
    await settle();
    expect(server.records.size).toBe(0);
    expect(store.load("beacon")).toEqual(progress(["a"]));

    server.state.failWith = null;
    window.dispatchEvent(new Event("online"));
    await settle();
    expect(server.records.get("beacon")?.done).toEqual(["a"]);

    server.state.failWith = 503;
    store.save("orchestra", progress(["b"]));
    await settle();
    server.state.failWith = null;
    store.save("path", progress(["c"]));
    await settle();
    expect([...server.records.keys()].sort()).toEqual(["beacon", "orchestra", "path"]);
  });

  it.each([401, 409, 422])("asks no more until the next opening after %i", async (status) => {
    const server = fakeServer();
    server.state.failWith = status;
    const store = started(server.api, local());
    await store.firstSync;
    server.state.failWith = null;

    store.save("beacon", progress(["a"]));
    window.dispatchEvent(new Event("online"));
    await settle();

    expect(server.api.all).toHaveBeenCalledOnce();
    expect(server.api.merge).not.toHaveBeenCalled();
  });

  it("works when localStorage throws", async () => {
    const blocked = {
      getItem: (): string | null => {
        throw new Error("blocked");
      },
      setItem: (): void => {
        throw new Error("blocked");
      },
    };
    const server = fakeServer([record("beacon", ["once"], { project_id: 4 })]);
    const store = started(server.api, createLocalProgressStore("user-1", blocked));
    await store.firstSync;
    expect(store.load("beacon")).toEqual(progress(["once"], 4));

    store.save("orchestra", progress(["tone"], 7));
    await settle();

    expect(store.load("orchestra")).toEqual(progress(["tone"], 7));
    expect(store.load("other")).toEqual(EMPTY_PROGRESS);
    expect(store.lessonIds().sort()).toEqual(["beacon", "orchestra"]);
    expect(store.projectIds().sort()).toEqual([4, 7]);
    expect(server.records.get("orchestra")?.done).toEqual(["tone"]);
  });

  it("asks once when started twice, as StrictMode does", async () => {
    const server = fakeServer();
    const storage = local();
    storage.save("beacon", progress(["a"]));
    const store = createSyncedProgressStore(server.api, storage);

    store.start()();
    stops.push(store.start());
    await store.firstSync;
    await settle();
    stops.push(store.start());
    await settle();

    expect(server.api.all).toHaveBeenCalledOnce();
    expect(server.api.merge).toHaveBeenCalledOnce();
  });

  it("does not make the page wait more than 5 seconds", async () => {
    vi.useFakeTimers();
    const server = fakeServer();
    server.state.hold = new Promise(() => {});
    const store = started(server.api, local());
    const done = vi.fn();
    void store.firstSync.then(done);

    await vi.advanceTimersByTimeAsync(4999);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toHaveBeenCalled();
  });
});
