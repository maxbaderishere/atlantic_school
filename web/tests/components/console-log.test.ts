import { describe, expect, it } from "vitest";

import { MAX_ENTRIES, createConsoleLog } from "../../src/components/console-log.ts";

function manualLog() {
  const frames: (() => void)[] = [];
  const log = createConsoleLog((cb) => frames.push(cb));
  return { frames, log };
}

describe("console log", () => {
  it("chunks arrive together on the next frame", () => {
    const { frames, log } = manualLog();
    log.write("a");
    log.write("b", "stderr");
    expect(log.getSnapshot()).toEqual([]);
    expect(frames).toHaveLength(1);
    frames[0]?.();
    expect(log.getSnapshot().map(({ text, kind }) => ({ text, kind }))).toEqual([
      { text: "a", kind: "stdout" },
      { text: "b", kind: "stderr" },
    ]);
  });

  it("system and error lines end with a newline", () => {
    const { frames, log } = manualLog();
    log.system("x");
    log.error("y\n");
    frames[0]?.();
    expect(log.getSnapshot().map((e) => e.text)).toEqual(["x\n", "y\n"]);
  });

  it("only the last MAX_ENTRIES are kept", () => {
    const { frames, log } = manualLog();
    for (let i = 0; i < MAX_ENTRIES + 5; i++) log.write(String(i));
    frames[0]?.();
    const snapshot = log.getSnapshot();
    expect(snapshot).toHaveLength(MAX_ENTRIES);
    expect(snapshot[0]?.text).toBe("5");
  });

  it("clear drops the queue too", () => {
    const { frames, log } = manualLog();
    log.write("a");
    log.clear();
    frames[0]?.();
    expect(log.getSnapshot()).toEqual([]);
  });
});
