// The typed API client: openapi-fetch over the generated schema (schema.ts), sending through the
// page's fetch, which adds the access token (core/auth.ts authorizedFetch).

import createClient from "openapi-fetch";

import type { paths } from "./schema.ts";

export type FetchWithAuth = (url: string, init?: RequestInit) => Promise<Response>;

/** openapi-fetch builds a Request, which outside a browser needs an absolute URL; it never leaves. */
const PLACEHOLDER_ORIGIN = "http://api.invalid";

export function createApiClient(fetchWithAuth: FetchWithAuth) {
  return createClient<paths>({
    baseUrl: PLACEHOLDER_ORIGIN,
    fetch: async (request) => {
      // request.text(), not request.body: not every browser has the latter
      const body = await request.text();
      return fetchWithAuth(request.url.slice(PLACEHOLDER_ORIGIN.length), {
        method: request.method,
        headers: Object.fromEntries(
          [...request.headers].map(([name, value]) => [
            name === "content-type" ? "Content-Type" : name,
            value,
          ]),
        ),
        body: body || undefined,
      });
    },
  });
}
