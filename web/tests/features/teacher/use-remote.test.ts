import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useRemote } from "../../../src/features/teacher/use-remote.ts";

/** A load whose answers the test gives, one for each request, in any order. */
function held() {
  const answers: ((value: string) => void)[] = [];
  const load = () => new Promise<string>((resolve) => answers.push(resolve));
  return { answers, load };
}

describe("useRemote", () => {
  // F11
  it.fails("keeps the answer of the newest request when an older one comes late", async () => {
    const { answers, load } = held();
    const { result } = renderHook(() => useRemote(load));
    let refreshed: Promise<void>;
    act(() => {
      refreshed = result.current.refresh();
    });
    await act(async () => {
      answers[1]!("new");
      await refreshed;
    });
    await act(async () => answers[0]!("old"));
    expect(result.current.state).toEqual({ status: "ready", data: "new" });
  });
});
