import { describe, expect, it, onTestFinished } from "vitest";

import type { Lesson } from "../../../src/core/lessons/format.ts";
import {
  createLocalProgressStore,
  EMPTY_PROGRESS,
  lessonProgress,
  lessonProjectName,
} from "../../../src/core/lessons/progress.ts";
import { memoryStorage } from "../../components/fake-projects.ts";

const text = { ru: "т", "pt-br": "t" };

function lesson(): Lesson {
  return {
    id: "first",
    order: 1,
    language: "blocks",
    title: text,
    summary: text,
    steps: [
      { kind: "theory", id: "intro", title: text, body: text },
      { kind: "theory", id: "outro", title: text, body: text },
    ],
    starter: null,
  };
}

describe("createLocalProgressStore", () => {
  it("behaves as empty when localStorage is blocked", () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    });
    onTestFinished(() => {
      if (descriptor) Object.defineProperty(globalThis, "localStorage", descriptor);
      else delete (globalThis as { localStorage?: unknown }).localStorage;
    });
    const store = createLocalProgressStore("user-1");
    expect(store.load("first")).toEqual(EMPTY_PROGRESS);
    expect(() => store.save("first", { done: ["intro"], hints: {}, projectId: 1 })).not.toThrow();
    expect(store.loadFreeProject("blocks")).toBeNull();
    expect(store.projectIds()).toEqual([]);
    expect(store.lessonIds()).toEqual([]);
  });

  it("saves and reads the progress of a lesson", () => {
    const storage = memoryStorage();
    const store = createLocalProgressStore("user-1", storage);
    const progress = { done: ["intro"], hints: { tower: 2 }, projectId: 7 };
    store.save("first", progress);
    expect(createLocalProgressStore("user-1", storage).load("first")).toEqual(progress);
    expect(store.load("other")).toEqual(EMPTY_PROGRESS);
  });

  it("keeps users apart", () => {
    const storage = memoryStorage();
    createLocalProgressStore("user-1", storage).save("first", { done: ["intro"], hints: {}, projectId: 1 });
    expect(createLocalProgressStore("user-2", storage).load("first")).toEqual(EMPTY_PROGRESS);
    expect(storage.items.has("mcide:lessons:user-1")).toBe(true);
  });

  it("treats garbage as empty progress", () => {
    for (const garbage of ["{nope", "[]", '{"version":2}', '{"version":1,"lessons":{"first":{"done":5}}}']) {
      const storage = memoryStorage();
      storage.items.set("mcide:lessons:user-1", garbage);
      const store = createLocalProgressStore("user-1", storage);
      expect(store.load("first")).toEqual(EMPTY_PROGRESS);
      expect(store.loadFreeProject("blocks")).toBeNull();
      expect(store.projectIds()).toEqual([]);
    }
  });

  it('does not let a "__proto__" key change the prototype', () => {
    const storage = memoryStorage();
    storage.items.set(
      "mcide:lessons:user-1",
      '{"version":1,"lessons":{"__proto__":{"done":["x"],"hints":{},"projectId":5}},"free":{"__proto__":{"projectId":6}}}',
    );
    const store = createLocalProgressStore("user-1", storage);
    expect(store.load("done")).toEqual(EMPTY_PROGRESS);
    expect(store.loadFreeProject("blocks")).toBeNull();
    expect(({} as Record<string, unknown>)["done"]).toBeUndefined();
  });

  it("keeps the free project per language", () => {
    const store = createLocalProgressStore("user-1", memoryStorage());
    expect(store.loadFreeProject("blocks")).toBeNull();
    store.saveFreeProject("blocks", { projectId: 3 });
    store.saveFreeProject("python", { projectId: null });
    expect(store.loadFreeProject("blocks")).toEqual({ projectId: 3 });
    expect(store.loadFreeProject("python")).toEqual({ projectId: null });
    store.saveFreeProject("blocks", null);
    expect(store.loadFreeProject("blocks")).toBeNull();
    expect(store.loadFreeProject("python")).toEqual({ projectId: null });
  });

  it("lists the project ids of all lessons", () => {
    const store = createLocalProgressStore("user-1", memoryStorage());
    store.save("a", { done: [], hints: {}, projectId: 4 });
    store.save("b", { done: [], hints: {}, projectId: null });
    store.save("c", { done: [], hints: {}, projectId: 9 });
    expect(store.projectIds().sort()).toEqual([4, 9]);
  });

  it("lists the lessons that have progress", () => {
    const store = createLocalProgressStore("user-1", memoryStorage());
    store.save("a", { done: ["intro"], hints: {}, projectId: null });
    store.save("b", { done: [], hints: {}, projectId: 2 });
    expect(store.lessonIds()).toEqual(["a", "b"]);
  });

  it("does not throw when the storage is blocked", () => {
    const blocked = {
      getItem: (): string | null => {
        throw new Error("blocked");
      },
      setItem: (): void => {
        throw new Error("blocked");
      },
    };
    const store = createLocalProgressStore("user-1", blocked);
    expect(store.load("first")).toEqual(EMPTY_PROGRESS);
    expect(() => store.save("first", EMPTY_PROGRESS)).not.toThrow();
    expect(() => store.saveFreeProject("blocks", { projectId: 1 })).not.toThrow();
  });
});

describe("lessonProgress", () => {
  it("counts only the steps of the lesson", () => {
    const result = lessonProgress(lesson(), { done: ["intro", "old-step"], hints: {}, projectId: null });
    expect(result).toEqual({ done: 1, total: 2, isComplete: false });
  });

  it("is complete when all steps are done", () => {
    const result = lessonProgress(lesson(), { done: ["outro", "intro", "old"], hints: {}, projectId: null });
    expect(result).toEqual({ done: 2, total: 2, isComplete: true });
  });
});

describe("lessonProjectName", () => {
  it("uses the title when it is free", () => {
    expect(lessonProjectName("Башня", ["Дом"])).toBe("Башня");
  });

  it("adds a number when the title is taken", () => {
    expect(lessonProjectName("Башня", ["Башня"])).toBe("Башня (2)");
    expect(lessonProjectName("Башня", ["Башня", "Башня (2)"])).toBe("Башня (3)");
  });
});
