// The server of the teacher panel in memory: /api/people (with lesson balances) and /api/groups with
// the rules the screens depend on (taken names, roles in use, one student in an individual group).
// Every request is recorded.
import { vi } from "vitest";

import type { components } from "../../../src/api/schema.ts";

type Schemas = components["schemas"];
export type Person = Schemas["Person"];
type Role = Person["role"];
type Balance = Schemas["Balance"];
export type LessonKind = Schemas["Group"]["kind"];

export interface Call {
  method: string;
  path: string;
  query: URLSearchParams;
  body: Record<string, unknown> | null;
}

interface StoredGroup {
  id: number;
  name: string;
  teacherId: number;
  memberIds: number[];
  kind: LessonKind;
}

export function person(id: number, extra: Partial<Person> = {}): Person {
  return {
    id,
    name: null,
    mc_nick: `Nick${id}`,
    username: `user${id}`,
    role: "student",
    is_active: true,
    balance_tracked: true,
    ...extra,
  };
}

export const ADMIN = person(1, { name: "Ада Админова", username: "ada", mc_nick: "AdaMC", role: "admin" });
export const BORIS = person(2, {
  name: "Борис Учителев",
  username: "boris",
  mc_nick: "BorisMC",
  role: "teacher",
});
/** A teacher without a name: the screens show the nick. */
export const CLARA = person(3, { username: "clara", mc_nick: "ClaraMC", role: "teacher" });
export const ANYA = person(10, { name: "Аня Ученикова", username: "anya", mc_nick: "AnyaMC" });
export const BORYA = person(11, { name: "Боря Ученичков", username: "borya", mc_nick: "BoryaMC" });
/** A student of no name: the screens show the nick. */
export const NAMELESS = person(12, { username: "nameless", mc_nick: "Steve" });
/** A disabled student: marked, cannot be newly added. */
export const SLEEPY = person(13, {
  name: "Соня Отключённая",
  username: "sonya",
  mc_nick: "SonyaMC",
  is_active: false,
});

export interface FakeServerOptions {
  people: Person[];
  /** Groups as [id, name, teacher id, member ids]. */
  groups?: [number, string, number, number[]][];
  /** Planned lessons per teacher id, for role_in_use. */
  lessons?: Record<number, number>;
  /** Kinds of the groups by id; "group" by default. */
  kinds?: Record<number, LessonKind>;
  /** Lessons left per student id; a kind that is named has entries, one that is not has none. */
  balances?: Record<number, Partial<Record<LessonKind, number>>>;
}

export function fakePanelServer({
  people,
  groups = [],
  lessons = {},
  kinds = {},
  balances = {},
}: FakeServerOptions) {
  const ledger = new Map(Object.entries(balances).map(([id, left]) => [Number(id), { ...left }]));
  const persons = new Map(people.map((p) => [p.id, { ...p }]));
  const stored: StoredGroup[] = groups.map(([id, name, teacherId, memberIds]) => ({
    id,
    name,
    teacherId,
    memberIds,
    kind: kinds[id] ?? "group",
  }));
  let nextGroupId = 100;
  const calls: Call[] = [];
  let gate: Promise<void> | null = null;
  let groupFailure: { status: number; code: string | null; data: Record<string, unknown> } | null = null;

  const server = {
    calls,
    /** Answer every request with this status (null: work normally). */
    failWith: null as number | null,
    /** Requests of this method and path wait until the returned function is called. */
    hold(): () => void {
      let release!: () => void;
      gate = new Promise<void>((resolve) => (release = resolve));
      return () => {
        gate = null;
        release();
      };
    },
    /** The next write to /api/groups answers like this (once). */
    failNextGroupWrite(status: number, code: string | null, data: Record<string, unknown> = {}): void {
      groupFailure = { status, code, data };
    },
    callsTo(method: string, path: string): Call[] {
      return calls.filter((call) => call.method === method && call.path === path);
    },
    ref(id: number) {
      const p = persons.get(id)!;
      return { id: p.id, name: p.name, mc_nick: p.mc_nick, username: p.username };
    },
    groupBody(group: StoredGroup) {
      return {
        id: group.id,
        name: group.name,
        teacher: server.ref(group.teacherId),
        members: group.memberIds.map((id) => server.ref(id)),
        kind: group.kind,
      };
    },
    kindOf(id: number): LessonKind {
      return stored.find((g) => g.id === id)?.kind ?? "group";
    },
    balanceOf(id: number): Balance {
      const left = ledger.get(id) ?? {};
      const of = (kind: LessonKind) => {
        const value = left[kind];
        const used = value !== undefined;
        return { left: value ?? 0, low: used && value <= 2, used };
      };
      const group = of("group");
      const individual = of("individual");
      return { tracked: group.used || individual.used, group, individual };
    },
    adjustBalance(id: number, body: Record<string, unknown>): Response {
      const target = persons.get(id);
      if (!target) {
        return error(404, "person_not_found");
      }
      if (target.role !== "student") {
        return error(409, "wrong_role");
      }
      const { lesson_kind: kind, amount, comment } = body;
      if (
        (kind !== "group" && kind !== "individual") ||
        typeof amount !== "number" ||
        !Number.isInteger(amount) ||
        amount === 0 ||
        Math.abs(amount) > 200 ||
        typeof comment !== "string" ||
        comment.trim().length < 1 ||
        comment.trim().length > 200
      ) {
        return error(422, null);
      }
      const left = ledger.get(id) ?? {};
      ledger.set(id, { ...left, [kind]: (left[kind] ?? 0) + amount });
      target.balance_tracked = true;
      return json(200, server.balanceOf(id));
    },
    /** Replaces fetch in this test; returns a restore function. */
    install(): () => void {
      vi.stubGlobal("fetch", (input: string, init: RequestInit = {}) => server.handle(input, init));
      return () => vi.unstubAllGlobals();
    },
    async handle(input: string, init: RequestInit): Promise<Response> {
      const url = new URL(input, "http://api.invalid");
      const method = (init.method ?? "GET").toUpperCase();
      const body = typeof init.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : null;
      calls.push({ method, path: url.pathname, query: url.searchParams, body });
      if (gate) {
        await gate;
      }
      if (server.failWith !== null) {
        return error(server.failWith, null);
      }
      if (groupFailure && method !== "GET" && url.pathname.startsWith("/api/groups")) {
        const { status, code, data } = groupFailure;
        groupFailure = null;
        return error(status, code, data);
      }
      const person = /^\/api\/people\/(\d+)$/.exec(url.pathname);
      const group = /^\/api\/groups\/(\d+)$/.exec(url.pathname);
      const balance = /^\/api\/people\/(\d+)\/balance$/.exec(url.pathname);
      if (balance && method === "GET") {
        const id = Number(balance[1]);
        return persons.has(id) ? json(200, server.balanceOf(id)) : error(404, "person_not_found");
      }
      if (balance && method === "POST") {
        return server.adjustBalance(Number(balance[1]), body ?? {});
      }
      if (url.pathname === "/api/people" && method === "GET") {
        return json(200, [...persons.values()]);
      }
      if (person && method === "PATCH") {
        return server.patchPerson(Number(person[1]), body ?? {});
      }
      if (url.pathname === "/api/groups" && method === "GET") {
        return json(
          200,
          stored.map((g) => server.groupBody(g)),
        );
      }
      if (url.pathname === "/api/groups" && method === "POST") {
        return server.createGroup(body ?? {});
      }
      if (group && method === "PATCH") {
        return server.patchGroup(Number(group[1]), body ?? {});
      }
      if (group && method === "DELETE") {
        const index = stored.findIndex((g) => g.id === Number(group[1]));
        if (index < 0) {
          return error(404, "group_not_found");
        }
        stored.splice(index, 1);
        return new Response(null, { status: 204 });
      }
      return error(404, null);
    },
    patchPerson(id: number, body: Record<string, unknown>): Response {
      const target = persons.get(id);
      if (!target) {
        return error(404, "person_not_found");
      }
      if (body.role !== undefined && target.role === "admin") {
        return error(409, "admin_role");
      }
      if (body.role !== undefined && body.role !== target.role) {
        const taught = stored.filter((g) => g.teacherId === id).map((g) => g.name);
        const joined = stored.filter((g) => g.memberIds.includes(id)).map((g) => g.name);
        const held = target.role === "teacher" ? taught : joined;
        const planned = target.role === "teacher" ? (lessons[id] ?? 0) : 0;
        if (held.length > 0 || planned > 0) {
          return error(409, "role_in_use", { groups: held, lessons: planned });
        }
        target.role = body.role as Role;
      }
      if ("name" in body) {
        target.name = typeof body.name === "string" ? body.name.trim() : null;
      }
      return json(200, target);
    },
    createGroup(body: Record<string, unknown>): Response {
      const name = String(body.name).trim();
      if (stored.some((g) => g.name === name)) {
        return error(409, "group_name_taken");
      }
      const created: StoredGroup = {
        id: nextGroupId++,
        name,
        teacherId: body.teacher_id as number,
        memberIds: body.member_ids as number[],
        kind: (body.kind as LessonKind | undefined) ?? "group",
      };
      if (created.kind === "individual" && created.memberIds.length > 1) {
        return error(409, "individual_group_full");
      }
      stored.push(created);
      return json(201, server.groupBody(created));
    },
    patchGroup(id: number, body: Record<string, unknown>): Response {
      const target = stored.find((g) => g.id === id);
      if (!target) {
        return error(404, "group_not_found");
      }
      const kind = (body.kind as LessonKind | undefined) ?? target.kind;
      const memberCount = Array.isArray(body.member_ids) ? body.member_ids.length : target.memberIds.length;
      if (kind === "individual" && memberCount > 1) {
        return error(409, "individual_group_full");
      }
      target.kind = kind;
      if (typeof body.name === "string") {
        const name = body.name.trim();
        if (stored.some((g) => g.id !== id && g.name === name)) {
          return error(409, "group_name_taken");
        }
        target.name = name;
      }
      if (typeof body.teacher_id === "number") {
        target.teacherId = body.teacher_id;
      }
      if (Array.isArray(body.member_ids)) {
        target.memberIds = body.member_ids as number[];
      }
      return json(200, server.groupBody(target));
    },
  };
  return server;
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function error(status: number, code: string | null, data: Record<string, unknown> = {}): Response {
  return json(status, { ok: false, error: "Something went wrong", data: code ? { code, ...data } : null });
}

/** Teachers and the admin as the server lists them, plus 100 students for the search. */
export function manyStudents(count = 100): Person[] {
  return Array.from({ length: count }, (_, i) =>
    person(1000 + i, { name: `Студент ${i + 1}`, username: `st${i + 1}`, mc_nick: `St${i + 1}` }),
  );
}
