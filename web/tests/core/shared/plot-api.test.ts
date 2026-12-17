// The /api/plot client: the reset request and its errors with the server's code and Retry-After.

import assert from "node:assert/strict";
import { test } from "vitest";

import { PlotApiError, createPlotApi } from "../../../src/core/shared/plot-api.ts";

function fakeFetch(respond: () => Response) {
  const calls: { url: string; method?: string }[] = [];
  const fetch = async (url: string, init: RequestInit = {}) => {
    calls.push({ url, method: init.method });
    return respond();
  };
  return { fetch, calls };
}

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers });

test("reset posts to /api/plot/reset and resolves on success", async () => {
  const { fetch, calls } = fakeFetch(() => json(200, { ok: true, data: {}, error: null }));

  await createPlotApi(fetch).reset();

  assert.deepEqual(calls, [{ url: "/api/plot/reset", method: "POST" }]);
});

test("a reset too soon carries the code and the seconds to wait", async () => {
  const { fetch } = fakeFetch(() =>
    json(429, { ok: false, error: "wait", data: { code: "too_many_requests" } }, { "Retry-After": "17" }),
  );

  const error = await createPlotApi(fetch)
    .reset()
    .catch((err: unknown) => err);

  assert.ok(error instanceof PlotApiError);
  assert.equal(error.status, 429);
  assert.equal(error.code, "too_many_requests");
  assert.equal(error.retryAfter, 17);
});

test("no plot yet is no_plot without a pause", async () => {
  const { fetch } = fakeFetch(() => json(409, { ok: false, error: "no plot", data: { code: "no_plot" } }));

  const error = (await createPlotApi(fetch)
    .reset()
    .catch((err: unknown) => err)) as PlotApiError;

  assert.equal(error.code, "no_plot");
  assert.equal(error.retryAfter, null);
});

test("a fetch that throws is a network error", async () => {
  const fetch = async () => {
    throw new TypeError("Failed to fetch");
  };

  const error = (await createPlotApi(fetch)
    .reset()
    .catch((err: unknown) => err)) as PlotApiError;

  assert.equal(error.status, 0);
  assert.equal(error.code, "network");
});

test("the check before a run asks where the player is and carries the refusal's code", async () => {
  const { fetch, calls } = fakeFetch(() =>
    json(404, { ok: false, error: "not online", data: { code: "player_not_found" } }),
  );

  const error = await createPlotApi(fetch)
    .checkPlayer()
    .catch((err: unknown) => err);

  assert.deepEqual(calls, [{ url: "/api/execute", method: "POST" }]);
  assert.ok(error instanceof PlotApiError);
  assert.equal(error.code, "player_not_found");
});
