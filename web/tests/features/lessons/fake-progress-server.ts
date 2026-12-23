// The server's side of the progress of lessons: fetch is replaced for /api/my/progress only, the
// records are kept per access token and merged as the contract of the endpoint says.
import { onTestFinished, vi } from "vitest";

import type { LessonRecord, LessonRecordUpload } from "../../../src/core/progress-api.ts";

const URL = "/api/my/progress";

/** How the server answers: as it should, not at all (no network), or never. */
export type Connection = "online" | "offline" | "silent";

export function fakeProgressServer() {
  const byToken = new Map<string, Map<string, LessonRecord>>();
  /** Every body that was sent, with the token it came with. */
  const uploads: { token: string; records: LessonRecordUpload[] }[] = [];
  let clock = 0;

  const recordsOf = (token: string): Map<string, LessonRecord> => {
    const records = byToken.get(token) ?? new Map<string, LessonRecord>();
    byToken.set(token, records);
    return records;
  };
  const list = (token: string): LessonRecord[] =>
    [...recordsOf(token).values()].sort((a, b) => (a.lesson_id < b.lesson_id ? -1 : 1));

  const merge = (token: string, sent: LessonRecordUpload[]): void => {
    const records = recordsOf(token);
    for (const lesson of sent) {
      const old = records.get(lesson.lesson_id);
      const done = [...new Set([...(old?.done ?? []), ...lesson.done])];
      const hints = { ...old?.hints };
      for (const [step, count] of Object.entries(lesson.hints)) {
        hints[step] = Math.max(count, hints[step] ?? 0);
      }
      const merged = { done, hints, project_id: lesson.project_id ?? old?.project_id ?? null };
      const before = old && { done: old.done, hints: old.hints, project_id: old.project_id };
      if (JSON.stringify(merged) === JSON.stringify(before)) continue;
      const updated_at = new Date(Date.UTC(2026, 11, 1, 10, 0, ++clock)).toISOString();
      records.set(lesson.lesson_id, { lesson_id: lesson.lesson_id, ...merged, updated_at });
    }
  };

  const server = {
    connection: "online" as Connection,
    uploads,
    /** Puts records on the server, as if another computer had sent them. */
    keep(token: string, ...records: (Partial<LessonRecord> & { lesson_id: string })[]): void {
      for (const record of records) {
        recordsOf(token).set(record.lesson_id, {
          done: [],
          hints: {},
          project_id: null,
          updated_at: "2026-12-01T10:00:00Z",
          ...record,
        });
      }
    },
    record: (token: string, lessonId: string): LessonRecord | undefined => recordsOf(token).get(lessonId),
  };

  const realFetch = globalThis.fetch;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}): Promise<Response> => {
    if (url !== URL) return realFetch(url, init);
    if (server.connection === "offline") throw new TypeError("Failed to fetch");
    if (server.connection === "silent") return new Promise<Response>(() => {});
    const token = (init.headers as Record<string, string>)["Authorization"]!.replace("Bearer ", "");
    if (init.method === "POST") {
      const records = JSON.parse(init.body as string) as LessonRecordUpload[];
      uploads.push({ token, records });
      merge(token, records);
    }
    return new Response(JSON.stringify(list(token)), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });

  return server;
}
