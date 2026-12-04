// @vitest-environment node
// src/api/schema.ts is generated from src/api/openapi.json (npm run gen:types); the JSON is written
// by the backend (uv run python -m app.openapi_spec) and checked there (tests/test_openapi_spec.py).
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import openapiTS, { astToString, type OpenAPI3 } from "openapi-typescript";
import { expect, it } from "vitest";

const API_DIR = join(import.meta.dirname, "..", "src", "api");

it("schema.ts is generated from the current openapi.json", async () => {
  const spec = JSON.parse(await readFile(join(API_DIR, "openapi.json"), "utf-8")) as OpenAPI3;
  const generated = astToString(await openapiTS(spec));
  const written = await readFile(join(API_DIR, "schema.ts"), "utf-8");
  // The CLI adds a header and formatting of its own; compare the types only
  const normalize = (text: string) =>
    text
      .replace(/^\/\*\*[\s\S]*?\*\/\s*/, "")
      .replace(/\r\n/g, "\n")
      .replace(/\s+/g, " ")
      .trim();
  expect(normalize(written), "the API changed: run `npm run gen`").toBe(normalize(generated));
});
