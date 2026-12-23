// The progress of lessons on the server: what /api/my/progress takes and gives.

import { createApiClient } from "../api/client.ts";
import type { components } from "../api/schema.ts";
import { authorizedFetch } from "./auth.ts";
import type { Session } from "./auth.ts";
import { PanelApiError } from "./shared/panel-api.ts";

export type LessonRecord = components["schemas"]["LessonRecord"];
export type LessonRecordUpload = components["schemas"]["LessonProgress"];

/**
 * The data of a successful answer.
 * @throws {PanelApiError} No answer came (status 0), or the server refused.
 */
async function unwrap<T>(request: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  let answer: Awaited<typeof request>;
  try {
    answer = await request;
  } catch (err) {
    throw new PanelApiError(0, "network", String(err));
  }
  const { data, error, response } = answer;
  if (!response.ok || data === undefined) {
    const refusal = error as { data?: { code?: string } | null } | null | undefined;
    throw new PanelApiError(response.status, refusal?.data?.code ?? null, `HTTP ${response.status}`);
  }
  return data;
}

export function createProgressApi(session: Session) {
  const client = createApiClient(authorizedFetch(session));
  return {
    all: () => unwrap<LessonRecord[]>(client.GET("/api/my/progress")),
    /** At most 100 lessons at once; answers with all records of the user. */
    merge: (records: LessonRecordUpload[]) =>
      unwrap<LessonRecord[]>(client.POST("/api/my/progress", { body: records })),
  };
}

export type ProgressApi = ReturnType<typeof createProgressApi>;
