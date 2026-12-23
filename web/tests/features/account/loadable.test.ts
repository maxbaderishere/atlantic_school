import { describe, expect, it, vi } from "vitest";

import { loadable } from "../../../src/features/account/loadable.ts";
import type { Remote, RemoteHandle } from "../../../src/features/teacher/use-remote.ts";

function handle(state: Remote<string[]>): RemoteHandle<string[]> {
  return { state, reload: vi.fn(), refresh: vi.fn(async () => {}), update: vi.fn() };
}

describe("loadable", () => {
  it("keeps waiting while the data is on its way", () => {
    expect(loadable(handle({ status: "loading" }))).toEqual({ status: "loading" });
  });

  it("gives the data that came", () => {
    expect(loadable(handle({ status: "ready", data: ["a"] }))).toEqual({ status: "ready", data: ["a"] });
  });

  it("offers to ask again after a failure", () => {
    const remote = handle({ status: "failed", error: new Error("HTTP 502") });
    const shown = loadable(remote);
    expect(shown.status).toBe("failed");
    if (shown.status === "failed") {
      shown.retry();
    }
    expect(remote.reload).toHaveBeenCalledTimes(1);
  });
});
