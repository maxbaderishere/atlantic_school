// The /api/projects client: methods, bodies, and errors with the server's code.

import assert from "node:assert/strict";
import { test } from "vitest";

import { ProjectsApiError, createProjectsApi } from "../../../src/core/shared/projects-api.ts";

interface Call extends RequestInit {
  url: string;
  headers?: Record<string, string>;
  body?: string;
}

function fakeFetch(respond: (url: string, init: RequestInit) => Response) {
  const calls: Call[] = [];
  const fetch = async (url: string, init: RequestInit = {}) => {
    calls.push({ url, ...init } as Call);
    return respond(url, init);
  };
  return { fetch, calls };
}

const json = (status: number, body: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status });

test("requests go to the right endpoints with JSON bodies", async () => {
  const { fetch, calls } = fakeFetch(() => json(200, {}));
  const api = createProjectsApi(fetch);

  await api.list("mcconstructor");
  await api.create("Дом", { format: "python" });
  await api.update(3, { name: "Замок" });

  assert.equal(calls[0]!.url, "/api/projects?language=mcconstructor");
  assert.equal(calls[0]!.method, "GET");
  assert.equal(calls[1]!.method, "POST");
  assert.deepEqual(JSON.parse(calls[1]!.body!), { name: "Дом", data: { format: "python" } });
  assert.equal(calls[1]!.headers!["Content-Type"], "application/json");
  assert.equal(calls[2]!.url, "/api/projects/3");
  assert.equal(calls[2]!.method, "PATCH");
});

test("delete answers null on 204", async () => {
  const { fetch } = fakeFetch(() => new Response(null, { status: 204 }));

  assert.equal(await createProjectsApi(fetch).remove(3), null);
});

test("an error carries the status and the server's code", async () => {
  const { fetch } = fakeFetch(() => json(409, { ok: false, error: "taken", data: { code: "name_taken" } }));

  await assert.rejects(createProjectsApi(fetch).create("Дом", {}), (err) => {
    assert.ok(err instanceof ProjectsApiError);
    assert.equal(err.status, 409);
    assert.equal(err.code, "name_taken");
    return true;
  });
});

test("no connection is status 0, code network", async () => {
  const fetch = async () => {
    throw new TypeError("Failed to fetch");
  };

  await assert.rejects(createProjectsApi(fetch).list("python"), { status: 0, code: "network" });
});
