// The lesson part of the panel server in memory: /api/lessons with the rules the screens depend on
// (a teacher sees own lessons only, a closed lesson stays closed). People and groups come from
// fake-panel-server.ts. Every request is recorded in `calls`.
import { vi } from "vitest";

import type { components } from "../../../src/api/schema.ts";
import { fakePanelServer, person } from "./fake-panel-server.ts";
import type { FakeServerOptions, Person } from "./fake-panel-server.ts";

type Schemas = components["schemas"];
export type Lesson = Schemas["Lesson"];
type Status = Lesson["status"];

export { person };
export type { Person };

export interface LessonSeed {
  id: number;
  group: number;
  /** Local wall clock: the screens show it unchanged in any zone. */
  start: Date;
  /** Length in minutes, 60 by default. */
  minutes?: number;
  /** The teacher; the group's by default. */
  teacher?: number;
  status?: Status;
  series?: string | null;
  feedback?: string;
  /** Texts about the participants of a conducted lesson, by student id. */
  notes?: Record<number, string>;
  /** Whether students already see the feedback; true by default. */
  shared?: boolean;
  /** Participants marked as not having come, by student id. */
  absent?: number[];
  /** Participants with no lessons left, by student id. */
  outOfLessons?: number[];
}

export interface ScheduleServerOptions extends Omit<FakeServerOptions, "lessons"> {
  /** Who asks: a teacher sees only own lessons. */
  actor: Person;
  lessons?: LessonSeed[];
}

interface Failure {
  status: number;
  code: string | null;
  data: Record<string, unknown>;
}

export function fakeScheduleServer({ actor, lessons: seeds = [], ...panelOptions }: ScheduleServerOptions) {
  const panel = fakePanelServer(panelOptions);
  const groups = new Map((panelOptions.groups ?? []).map((g) => [g[0], g]));
  const stored: Lesson[] = [];
  let nextId = 500;
  let failure: Failure | null = null;
  let lessonGate: Promise<void> | null = null;
  let listGate: Promise<void> | null = null;
  const lessonCalls = (method: string, path: RegExp | string) =>
    panel.calls.filter(
      (call) =>
        call.method === method && (typeof path === "string" ? call.path === path : path.test(call.path)),
    );

  const people = new Map((panelOptions.people ?? []).map((p) => [p.id, p]));
  const ref = (id: number) => {
    const p = people.get(id)!;
    return { id: p.id, name: p.name, mc_nick: p.mc_nick, username: p.username };
  };

  const build = (seed: LessonSeed): Lesson => {
    const group = groups.get(seed.group)!;
    const status = seed.status ?? "planned";
    const end = new Date(seed.start.getTime() + (seed.minutes ?? 60) * 60_000);
    return {
      id: seed.id,
      group: { id: group[0], name: group[1] },
      teacher: ref(seed.teacher ?? group[2]),
      participants: group[3].map((id) => ({
        ...ref(id),
        feedback: status === "conducted" ? (seed.notes?.[id] ?? "") : "",
        attended: !seed.absent?.includes(id),
        out_of_lessons: seed.outOfLessons?.includes(id) ?? false,
      })),
      starts_at: seed.start.toISOString(),
      ends_at: end.toISOString(),
      series_id: seed.series ?? null,
      status,
      feedback: seed.feedback ?? "",
      feedback_shared: seed.shared ?? true,
    };
  };
  stored.push(...seeds.map(build));

  const json = (status: number, body: unknown): Response =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  const error = (status: number, code: string | null, data: Record<string, unknown> = {}): Response =>
    json(status, {
      ok: false,
      error: "Something went wrong",
      data: code ? { code, ...data } : Object.keys(data).length > 0 ? data : null,
    });

  const mine = (lesson: Lesson): boolean => actor.role === "admin" || lesson.teacher.id === actor.id;
  const find = (id: number): Lesson | undefined => stored.find((l) => l.id === id && mine(l));

  const server = {
    ...panel,
    /** The lessons as the server holds them now. */
    lessons: stored,
    /** The next write to /api/lessons answers like this (once). */
    failNext(status: number, code: string | null, data: Record<string, unknown> = {}): void {
      failure = { status, code, data };
    },
    /** Writes to /api/lessons wait until the returned function is called. */
    holdLessons(): () => void {
      let release!: () => void;
      lessonGate = new Promise<void>((resolve) => (release = resolve));
      return () => {
        lessonGate = null;
        release();
      };
    },
    /** The next read of the list waits until the returned function is called. */
    holdNextList(): () => void {
      let release!: () => void;
      listGate = new Promise<void>((resolve) => (release = resolve));
      return release;
    },
    lessonCalls,
    /** Replaces fetch in this test; returns a restore function. */
    install(): () => void {
      vi.stubGlobal("fetch", (input: string, init: RequestInit = {}) => server.handle(input, init));
      return () => vi.unstubAllGlobals();
    },
    async handle(input: string, init: RequestInit): Promise<Response> {
      const url = new URL(input, "http://api.invalid");
      if (url.pathname === "/api/groups" && (init.method ?? "GET") === "GET" && actor.role === "teacher") {
        // The server gives a teacher own groups only
        panel.calls.push({ method: "GET", path: url.pathname, query: url.searchParams, body: null });
        const own = [...groups.values()].filter((g) => g[2] === actor.id);
        return json(
          200,
          own.map((g) => ({
            id: g[0],
            name: g[1],
            teacher: ref(g[2]),
            members: g[3].map(ref),
            kind: panel.kindOf(g[0]),
          })),
        );
      }
      if (!url.pathname.startsWith("/api/lessons")) {
        return panel.handle(input, init);
      }
      const method = (init.method ?? "GET").toUpperCase();
      const body = typeof init.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : null;
      panel.calls.push({ method, path: url.pathname, query: url.searchParams, body });
      if (method === "GET") {
        const gate = listGate;
        listGate = null;
        if (gate) {
          await gate;
        }
        return server.list(url.searchParams);
      }
      if (lessonGate) {
        await lessonGate;
      }
      if (failure) {
        const { status, code, data } = failure;
        failure = null;
        return error(status, code, data);
      }
      const one = /^\/api\/lessons\/(\d+)(?:\/(cancel|conduct|feedback|attendance))?$/.exec(url.pathname);
      if (url.pathname === "/api/lessons" && method === "POST") {
        return server.create(body ?? {});
      }
      if (!one) {
        return error(404, null);
      }
      const lesson = find(Number(one[1]));
      if (!lesson) {
        return error(404, "lesson_not_found");
      }
      const action = one[2];
      if (!action && method === "PATCH") {
        return server.move(lesson, body ?? {});
      }
      if (!action && method === "DELETE") {
        const scope = url.searchParams.get("scope");
        for (const l of server.scoped(lesson, scope)) {
          stored.splice(stored.indexOf(l), 1);
        }
        return new Response(null, { status: 204 });
      }
      if (action === "cancel" && method === "POST") {
        if (lesson.status !== "planned") {
          return error(409, "lesson_closed");
        }
        const changed = server.scoped(lesson, String(body?.scope)).filter((l) => l.status === "planned");
        changed.forEach((l) => (l.status = "cancelled"));
        return json(200, changed);
      }
      if (action === "conduct" && method === "POST") {
        if (lesson.status !== "planned") {
          return error(409, "lesson_closed");
        }
        if (new Date(lesson.starts_at).getTime() > Date.now()) {
          return error(409, "lesson_not_started");
        }
        lesson.status = "conducted";
        return json(200, lesson);
      }
      if (action === "feedback" && method === "PUT") {
        if (lesson.status !== "conducted") {
          return error(409, "lesson_not_conducted");
        }
        lesson.feedback = typeof body?.feedback === "string" ? body.feedback : "";
        lesson.feedback_shared = true;
        const notes = (body?.participants ?? []) as { student_id: number; feedback: string }[];
        for (const p of lesson.participants) {
          p.feedback = notes.find((n) => n.student_id === p.id)?.feedback ?? "";
        }
        return json(200, lesson);
      }
      if (action === "attendance" && method === "PUT") {
        if (lesson.status !== "conducted") {
          return error(409, "lesson_not_conducted");
        }
        const absent = (body?.absent_ids ?? []) as number[];
        if (absent.some((id) => !lesson.participants.some((p) => p.id === id))) {
          return error(404, "person_not_found");
        }
        for (const p of lesson.participants) {
          p.attended = !absent.includes(p.id);
        }
        return json(200, lesson);
      }
      return error(404, null);
    },
    /** The lesson, or it and the following ones of its series. */
    scoped(lesson: Lesson, scope: string | null): Lesson[] {
      if (scope !== "following" || lesson.series_id === null) {
        return [lesson];
      }
      return stored.filter(
        (l) => l.series_id === lesson.series_id && l.starts_at >= lesson.starts_at && mine(l),
      );
    },
    list(query: URLSearchParams): Response {
      const from = new Date(query.get("from") ?? "").getTime();
      const to = new Date(query.get("to") ?? "").getTime();
      const wanted = query.get("teacher_id");
      if (actor.role !== "admin" && wanted !== null && Number(wanted) !== actor.id) {
        return error(404, "person_not_found");
      }
      const rows = stored.filter(
        (l) =>
          mine(l) &&
          (wanted === null || l.teacher.id === Number(wanted)) &&
          new Date(l.starts_at).getTime() < to &&
          new Date(l.ends_at).getTime() > from,
      );
      return json(
        200,
        rows.sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
      );
    },
    create(body: Record<string, unknown>): Response {
      const group = groups.get(Number(body.group_id));
      if (!group || (actor.role !== "admin" && group[2] !== actor.id)) {
        return error(404, "group_not_found");
      }
      const start = new Date(String(body.starts_at));
      const minutes = (new Date(String(body.ends_at)).getTime() - start.getTime()) / 60_000;
      const made = build({
        id: nextId++,
        group: group[0],
        start,
        minutes,
        teacher: typeof body.teacher_id === "number" ? body.teacher_id : undefined,
      });
      stored.push(made);
      return json(201, [made]);
    },
    move(lesson: Lesson, body: Record<string, unknown>): Response {
      if (lesson.status !== "planned") {
        return error(409, "lesson_closed");
      }
      if (typeof body.starts_at === "string" && typeof body.ends_at === "string") {
        lesson.starts_at = new Date(body.starts_at).toISOString();
        lesson.ends_at = new Date(body.ends_at).toISOString();
      }
      if (typeof body.teacher_id === "number") {
        lesson.teacher = ref(body.teacher_id);
      }
      return json(200, lesson);
    },
  };
  return server;
}

/** A busy person of a `schedule_conflict` answer: the existing lesson's time, local wall clock. */
export function conflict(
  who: "teacher" | "student",
  id: number,
  people: Person[],
  start: Date,
  minutes = 60,
) {
  const p = people.find((candidate) => candidate.id === id)!;
  return {
    who,
    person: { id: p.id, name: p.name, mc_nick: p.mc_nick, username: p.username },
    starts_at: start.toISOString(),
    ends_at: new Date(start.getTime() + minutes * 60_000).toISOString(),
  };
}
