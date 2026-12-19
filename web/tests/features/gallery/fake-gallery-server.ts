// The gallery of the server in memory: /api/gallery with the check by an admin. Every request is recorded.
import { vi } from "vitest";

import type { components } from "../../../src/api/schema.ts";

type Schemas = components["schemas"];
type Entry = Schemas["ReviewedEntry"];

export const PYTHON_DATA = {
  format: "python",
  version: 1,
  files: { "main.py": "build_castle()\n", "towers.py": "TOWERS = 4\n" },
};

export const BLOCKS_DATA = {
  format: "mcconstructor",
  version: 1,
  workspace: { blocks: { languageVersion: 0, blocks: [{ type: "mc_when_run", x: 40, y: 40 }] } },
};

export function galleryEntry(id: number, extra: Partial<Entry> = {}): Entry {
  return {
    id,
    project_id: id * 10,
    title: `Проект ${id}`,
    description: "",
    language: "python",
    author_nick: "AnyaMC",
    has_photo: false,
    submitted_at: "2026-12-19T10:00:00Z",
    status: "approved",
    note: null,
    revision: 1,
    ...extra,
  };
}

export function fakeGalleryServer(entries: Entry[], data: Record<number, object> = {}) {
  const stored = entries.map((entry) => ({ ...entry }));
  const calls: { method: string; path: string; body: unknown }[] = [];
  const json = (status: number, body: unknown): Response => Response.json(body, { status });
  const error = (status: number, code: string): Response =>
    json(status, { ok: false, error: code, data: { code } });

  const server = {
    stored,
    calls,
    async handle(input: string, init: RequestInit = {}): Promise<Response> {
      const url = new URL(input, "http://api.invalid");
      const method = (init.method ?? "GET").toUpperCase();
      const body = typeof init.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : null;
      calls.push({ method, path: url.pathname, body });
      const page = (items: Entry[], size: number): Response => {
        const offset = Number(url.searchParams.get("offset") ?? 0);
        return json(200, items.slice(offset, offset + Number(url.searchParams.get("limit") ?? size)));
      };
      if (url.pathname === "/api/gallery") {
        return page(
          stored.filter((entry) => entry.status === "approved"),
          24,
        );
      }
      if (url.pathname === "/api/gallery/moderation") {
        const status = url.searchParams.get("status") ?? "pending";
        return page(
          stored.filter((entry) => entry.status === status),
          50,
        );
      }
      const review = /^\/api\/gallery\/moderation\/(\d+)$/.exec(url.pathname);
      const opened = /^\/api\/gallery\/(\d+)(\/photo)?$/.exec(url.pathname);
      const entry = stored.find((candidate) => candidate.id === Number((review ?? opened)?.[1]));
      if (!entry) {
        return error(404, "gallery_entry_not_found");
      }
      if (review) {
        if (body?.revision !== entry.revision) {
          return error(409, "gallery_entry_changed");
        }
        entry.status = body.status as Entry["status"];
        entry.note = (body.note as string) || null;
        entry.revision += 1;
        return json(200, entry);
      }
      if (opened?.[2]) {
        return new Response(new Blob(["picture"], { type: "image/jpeg" }));
      }
      return json(200, { ...entry, data: data[entry.id] ?? PYTHON_DATA });
    },
    install(): void {
      vi.stubGlobal("fetch", (input: string, init?: RequestInit) => server.handle(input, init));
    },
  };
  return server;
}
