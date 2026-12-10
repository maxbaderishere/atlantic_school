// The /api/plot endpoints: the signed-in student's own plot in the Minecraft world.
// See app/modules/plots/router.py. No pair in static/js: the button lives only in the new front.

import { createApiClient } from "../../api/client.ts";
import type { FetchWithAuth } from "../../api/client.ts";
import type { components } from "../../api/schema.ts";
import type { ErrorCode } from "../../api/types.ts";

/** A request about the plot failed. */
export class PlotApiError extends Error {
  status: number;
  code: ErrorCode | "network" | null;
  /** Seconds to wait before the next try, from Retry-After; null when the server did not say. */
  retryAfter: number | null;

  /**
   * @param status HTTP status, 0 when the server could not be reached.
   * @param code `data.code` of the answer, such as "no_plot".
   */
  constructor(
    status: number,
    code: ErrorCode | "network" | null,
    message: string,
    retryAfter: number | null = null,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

/**
 * @param fetchWithAuth fetch that adds the access token (auth.ts authorizedFetch).
 */
export function createPlotApi(fetchWithAuth: FetchWithAuth) {
  const client = createApiClient(async (url, init) => {
    try {
      return await fetchWithAuth(url, init);
    } catch (err) {
      const message = (err as { message?: string } | null | undefined)?.message ?? String(err);
      throw new PlotApiError(0, "network", message);
    }
  });

  return {
    /**
     * Puts the plot back the way it was given out; resolves once it is clear, in a few seconds.
     * @throws {PlotApiError} "no_plot" (409), "too_many_requests" (429, with retryAfter), or the
     *   plugin could not do it.
     */
    async reset(): Promise<void> {
      const { error, response } = await client.POST("/api/plot/reset");
      if (!response.ok) {
        const answer = error as Partial<components["schemas"]["ErrorResult"]> | null | undefined;
        const retryAfter = Number(response.headers.get("Retry-After"));
        throw new PlotApiError(
          response.status,
          answer?.data?.code ?? null,
          answer?.error ?? `HTTP ${response.status}`,
          Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null,
        );
      }
    },
  };
}

export type PlotApi = ReturnType<typeof createPlotApi>;
