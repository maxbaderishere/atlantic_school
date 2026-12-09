import { afterEach, describe, expect, it, vi } from "vitest";
import { dispose, isRunning, run, start } from "../../src/core/runner.ts";
import { FromWorker } from "../../src/core/protocol.ts";

const workers: FakeWorker[] = [];

class FakeWorker {
  posted: unknown[] = [];
  terminate = vi.fn();
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;

  constructor() {
    workers.push(this);
  }

  postMessage(message: unknown) {
    this.posted.push(message);
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  dispose();
  workers.length = 0;
});

function workerAt(index: number): FakeWorker {
  const found = workers[index];
  if (!found) {
    throw new Error(`no worker ${index}`);
  }
  return found;
}

function stubBrowser() {
  vi.stubGlobal("crossOriginIsolated", true);
  vi.stubGlobal("Worker", FakeWorker);
}

describe("runner.dispose", () => {
  it("dispose ends the worker and a new start makes a new one", () => {
    stubBrowser();
    start({});
    expect(workers).toHaveLength(1);
    dispose();
    expect(workerAt(0).terminate).toHaveBeenCalledTimes(1);
    expect(isRunning()).toBe(false);
    start({});
    expect(workers).toHaveLength(2);
  });

  it("after dispose run is refused until the new worker is ready", () => {
    stubBrowser();
    start({});
    workerAt(0).onmessage!({ data: { type: FromWorker.READY } });
    dispose();
    start({});
    expect(run({ "main.py": "" })).toBe(false);
  });

  it("callbacks of the old page are not called after dispose", () => {
    stubBrowser();
    const onReady = vi.fn();
    const newOnReady = vi.fn();
    start({ onReady });
    const old = workerAt(0);
    dispose();
    start({ onReady: newOnReady });
    // The old worker is unhooked: nothing it sends can reach the new page's callbacks
    expect(old.onmessage).toBeNull();
    expect(old.onerror).toBeNull();
    expect(onReady).not.toHaveBeenCalled();
    expect(newOnReady).not.toHaveBeenCalled();
    expect(run({ "main.py": "" })).toBe(false);
  });
});
