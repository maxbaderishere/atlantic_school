// @vitest-environment node
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { plug, shadowMaterial, shadowNumber, shadowText } from "../../../src/core/constructor/define.ts";
import { SKIP, runWorkspace, workspaceOf, whenRun, say } from "./run-harness.ts";

const stop = { type: "mc_stop" };
const stopAll = { type: "mc_stop", fields: { SCOPE: "ALL" } };
const at = { X: shadowNumber(2), Y: shadowNumber(-1), Z: shadowNumber(3) };
const coords = { x: 2, y: -1, z: 3, block: "stone" };
const wait = { type: "mc_wait", inputs: { SECONDS: shadowNumber(0.3) } };

describe.skipIf(SKIP)("game events", () => {
  test("two handlers see the same break and keep their own event across a pause", () => {
    const state = workspaceOf(
      {
        ...whenRun([wait, say(plug({ type: "mc_event_x" })), stop]),
        type: "mc_when_break_block",
        inputs: { BLOCK: shadowMaterial("stone") },
      },
      { ...whenRun([say(plug({ type: "mc_event_block" })), stop]), type: "mc_when_break_at", inputs: at },
      { ...whenRun([say(plug({ type: "mc_event_y" })), stop]), type: "mc_when_sneak" },
    );
    const result = runWorkspace(
      state,
      {
        events: {
          batch: [
            { ...coords, kind: "place" },
            { ...coords, kind: "break", x: 8, block: "dirt" },
            { ...coords, kind: "break" },
            { ...coords, kind: "sneak", y: 4 },
          ],
        },
      },
      { maxRequests: 12 },
    );
    assert.equal(result.error, null);
    assert.equal(result.stopped, false);
    assert.deepEqual(
      result.requests.filter((r) => r.name === "message").map((r) => r.args.text),
      ["stone", "4", "2"],
    );
    assert.deepEqual(result.requests.slice(0, 2), [{ cursor: null }, { cursor: 0 }]);
  });

  test("each step restarts the stack, stop all ends the waiting stacks too", () => {
    const state = workspaceOf(
      {
        ...whenRun([say(plug({ type: "mc_event_z" }))]),
        type: "mc_when_step_block",
        inputs: { BLOCK: shadowMaterial("stone") },
      },
      whenRun([wait, stopAll]),
    );
    const result = runWorkspace(
      state,
      {
        events: {
          batch: [
            { ...coords, kind: "step" },
            { ...coords, kind: "step", z: 5 },
          ],
        },
      },
      { maxRequests: 12 },
    );
    assert.equal(result.error, null);
    assert.deepEqual(
      result.requests.filter((r) => r.name === "message").map((r) => r.args.text),
      ["3", "5"],
    );
    assert.equal(result.stopped, false);
  });

  test("a timer runs locally and stops with all scripts", () => {
    const result = runWorkspace(
      workspaceOf(
        {
          ...whenRun([say(shadowText("tick"))]),
          type: "mc_when_every",
          inputs: { SECONDS: shadowNumber(0.12) },
        },
        whenRun([wait, stopAll]),
      ),
      {},
      { maxRequests: 5 },
    );
    assert.equal(result.error, null);
    assert.deepEqual(
      result.requests.map((r) => r.args.text),
      ["tick", "tick"],
    );
  });

  test("a zero timer points at the hat instead of spinning", () => {
    const timer = {
      ...whenRun([say(shadowText("tick"))]),
      type: "mc_when_every",
      id: "timer",
      inputs: { SECONDS: shadowNumber(0) },
    };
    const result = runWorkspace(workspaceOf(timer), {}, { maxRequests: 2 });
    assert.equal(result.error?.type, "InvalidIntervalError");
    assert.equal(result.blockId, "timer");
    assert.deepEqual(result.requests, []);
  });

  test("an event value outside its handler explains the error", () => {
    const result = runWorkspace(workspaceOf(whenRun([say(plug({ type: "mc_event_x" }))])));
    assert.equal(result.error?.type, "MissingEventError");
    assert.match(result.message, /событи/);
  });
});
