import { afterEach, describe, expect, it, vi } from "vitest";
import { answer, dispose, isRunning, run, start, stop } from "../../src/core/runner.ts";
import { waitForAnswer } from "../../src/core/input-channel.ts";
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

describe("the end of a run", () => {
  it("onDone gets the commands of the worker's message", () => {
    stubBrowser();
    const onDone = vi.fn();
    start({ onDone });
    const commands = [{ type: "world", name: "place", args: { x: 1, y: 0, z: 2, block: "stone" } }];
    workerAt(0).onmessage!({ data: { type: FromWorker.DONE, commands } });
    expect(onDone).toHaveBeenCalledWith(commands);
  });
});

describe("input() of the program", () => {
  /** A running program that calls input(); `react` is what the page does with the question. */
  function askWhileRunning(react: () => void) {
    stubBrowser();
    const onInput = vi.fn(react);
    start({ onInput });
    const worker = workerAt(0);
    worker.onmessage!({ data: { type: FromWorker.READY } });
    run({ "main.py": "" });
    const { inputBuffer } = worker.posted[0] as { inputBuffer: SharedArrayBuffer };
    const question = () => worker.onmessage!({ data: { type: FromWorker.INPUT, prompt: "?" } });
    const result = waitForAnswer(inputBuffer, question, () => false);
    return { result, onInput, question };
  }

  it("the answer of the page wakes the worker", () => {
    const { result, onInput } = askWhileRunning(() => answer("Макс"));
    expect(onInput).toHaveBeenCalledWith("?");
    expect(result).toBe("Макс");
  });

  it("Stop wakes the worker without an answer; a late question is not shown", () => {
    const { result, onInput, question } = askWhileRunning(() => stop());
    expect(result).toBeUndefined();
    question();
    expect(onInput).toHaveBeenCalledTimes(1);
  });

  it("without a question there is nothing to answer", () => {
    stubBrowser();
    expect(answer("7")).toBe(false);
    start({});
    expect(answer("7")).toBe(false);
  });
});

describe("the token of the program", () => {
  type Handlers = Parameters<typeof start>[0];

  /** The worker asks for a token; `react` is what happens while it sleeps. */
  function askForToken(handlers: Record<string, unknown>, react: () => void = () => {}) {
    stubBrowser();
    start(handlers as Handlers);
    const worker = workerAt(0);
    worker.onmessage!({ data: { type: FromWorker.READY } });
    run({ "main.py": "" });
    const init = worker.posted[0] as Record<string, unknown>;
    const { tokenBuffer } = init as { tokenBuffer: SharedArrayBuffer };
    const header = new Int32Array(tokenBuffer, 0, 1);
    Atomics.store(header, 0, 1); // asking, as waitForAnswer does before it sleeps
    worker.onmessage!({ data: { type: "token" } });
    react();
    return { init, state: () => Atomics.load(header, 0) };
  }

  it.fails("the page gives the worker a token when it asks, and none at the start", async () => {
    const { init, state } = askForToken({ getToken: async () => "run-1" });
    expect(init).not.toHaveProperty("token");
    await vi.waitFor(() => expect(state()).toBe(2));
  });

  it.fails("without a session the worker wakes up as well", async () => {
    const { state } = askForToken({ getToken: () => Promise.reject(new Error("signed out")) });
    await vi.waitFor(() => expect(state()).toBe(2));
  });

  it.fails("Stop wakes the worker that waits for a token", () => {
    const { state } = askForToken({ getToken: () => new Promise(() => {}) }, () => stop());
    expect(state()).toBe(3);
  });
});
