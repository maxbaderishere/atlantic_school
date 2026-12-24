// The server of the personal account for the tests of its sections: every address the account asks,
// and an error for any other (docs/PLAN_school_account_tasks.md, group F).
import type { RouteObject } from "react-router";
import { vi } from "vitest";

import type { components } from "../../../src/api/schema.ts";
import type { Locale } from "../../../src/core/shared/locale.ts";
import { routes } from "../../../src/routes.tsx";
import { renderRoutes, testSession } from "../../render.tsx";

type Schemas = components["schemas"];
export type MyLesson = Schemas["MyLesson"];
export type LedgerEntry = Schemas["LedgerEntry"];
export type LessonRecord = Schemas["LessonRecord"];
export type ProjectSummary = Schemas["ProjectSummary"];
export type Payment = Schemas["Payment"];
export type Role = "student" | "teacher" | "admin";

export const DAY_MS = 86_400_000;
const HISTORY_PAGE = 50;
export const PAYMENT_ID = "11111111-1111-4111-8111-111111111111";

/** A lesson of the student that starts `days` from now; negative is over. */
export function lesson(id: number, group: string, days: number, extra: Partial<MyLesson> = {}): MyLesson {
  const start = Date.now() + days * DAY_MS;
  return {
    id,
    group,
    teacher: { name: null, mc_nick: "Annie" },
    starts_at: new Date(start).toISOString(),
    ends_at: new Date(start + 3_600_000).toISOString(),
    status: days < 0 ? "conducted" : "planned",
    feedback: "",
    ...extra,
  };
}

/** A row of the balance history; a greater `id` is a later one. */
export function entry(
  id: number,
  kind: LedgerEntry["kind"],
  amount: number,
  extra: Partial<LedgerEntry> = {},
): LedgerEntry {
  return {
    id,
    lesson_kind: "group",
    amount,
    kind,
    lesson_starts_at: null,
    comment: "",
    created_at: new Date(Date.UTC(2026, 10, 1, 12, id)).toISOString(),
    ...extra,
  };
}

/** A project that was changed `days` ago. */
export function project(
  id: number,
  name: string,
  language: ProjectSummary["language"],
  days: number,
): ProjectSummary {
  const changed = new Date(Date.now() - days * DAY_MS).toISOString();
  return { id, name, language, revision: 1, created_at: changed, updated_at: changed };
}

export function record(lessonId: string, done: string[], extra: Partial<LessonRecord> = {}): LessonRecord {
  return {
    lesson_id: lessonId,
    done,
    hints: {},
    project_id: null,
    updated_at: new Date().toISOString(),
    ...extra,
  };
}

/** A payment of ten group lessons that waits for the Pix money. */
export function pixPayment(extra: Partial<Payment> = {}): Payment {
  return {
    public_id: PAYMENT_ID,
    status: "pending",
    method: "pix",
    lesson_kind: "group",
    lessons: 10,
    label: "lessons",
    amount_cents: 55000,
    currency: "BRL",
    created_at: new Date().toISOString(),
    paid_at: null,
    checkout: {
      kind: "pix",
      copy_paste: "PIX-CODE-123",
      expires_at: new Date(Date.now() + 3_600_000).toISOString(),
    },
    ...extra,
  };
}

/** What a computer has of one lesson, as `core/lessons/progress.ts` keeps it. */
export interface LocalProgress {
  done: string[];
  hints: Record<string, number>;
  projectId: number | null;
}

/** The password of the signed-in user. */
export const CURRENT_PASSWORD = "old password";

/** What the server says about the signed-in user. */
export const PROFILE = { name: "Максим Петров", username: "maksim.petrov", mc_nick: "BuilderSteve" };

export interface AccountOptions {
  role?: Role;
  locale?: Locale;
  /** A visitor who is not signed in. */
  guest?: boolean;
  lessons?: MyLesson[];
  /** Lessons left of the kinds that have entries; none means lessons are not counted. */
  left?: { group?: number; individual?: number };
  history?: LedgerEntry[];
  progress?: LessonRecord[];
  /** Progress of this computer, seeded before the page is drawn. */
  local?: Record<string, LocalProgress>;
  projects?: ProjectSummary[];
  payments?: Payment[];
  /** What the family told about the student; nothing by default. */
  profile?: Partial<Schemas["Profile"]>;
  /** A login somebody else has. */
  takenLogin?: string;
  /** Paths that answer 503 while they are in the set. */
  down?: string[];
}

/** The editors are not what these tests are about: a line stands for each of them. */
function withStubEditors(list: RouteObject[]): RouteObject[] {
  return list.map((route) => {
    if (route.path === "/ide") return { path: "/ide", element: "Python editor" };
    if (route.path === "/blocks") return { path: "/blocks", element: "Block editor" };
    return route.children ? { ...route, children: withStubEditors(route.children) } : route;
  });
}

function merge(server: LessonRecord[], sent: Schemas["LessonProgress"][]): void {
  for (const lessonSent of sent) {
    const old = server.find((item) => item.lesson_id === lessonSent.lesson_id);
    if (!old) {
      server.push({ ...lessonSent, updated_at: new Date().toISOString() });
      continue;
    }
    const done = [...new Set([...old.done, ...lessonSent.done])];
    const hints = { ...old.hints };
    for (const [step, count] of Object.entries(lessonSent.hints)) {
      hints[step] = Math.max(hints[step] ?? 0, count);
    }
    const projectId = lessonSent.project_id ?? old.project_id;
    const same =
      done.length === old.done.length &&
      JSON.stringify(hints) === JSON.stringify(old.hints) &&
      projectId === old.project_id;
    if (!same) {
      Object.assign(old, { done, hints, project_id: projectId, updated_at: new Date().toISOString() });
    }
  }
}

/** Opens the app at `path` with a server that the test may change while the page is open. */
export function openAccount(
  path: string,
  {
    role = "student",
    locale = "ru",
    guest = false,
    lessons = [],
    left = {},
    history = [],
    progress = [],
    local,
    projects = [],
    payments = [],
    profile: told = {},
    takenLogin,
    down = [],
  }: AccountOptions = {},
) {
  const session = testSession(role);
  // Not the names of the session, which the header shows: the account's own are then the only ones
  const profile: Schemas["Profile"] = {
    ...session.user,
    ...PROFILE,
    birth_date: null,
    gender: null,
    email: null,
    ...told,
  };
  const server = {
    lessons,
    left,
    history,
    progress: structuredClone(progress),
    projects,
    payments,
    down: new Set(down),
    /** Too many wrong passwords. */
    locked: false,
  };

  const balance = (): Schemas["Balance"] => {
    const of = (value: number | undefined) => ({
      left: value ?? 0,
      low: value !== undefined && value <= 2,
      used: value !== undefined,
    });
    const group = of(server.left.group);
    const individual = of(server.left.individual);
    return { tracked: group.used || individual.used, group, individual };
  };

  /** Saves `changes` of the profile once the current password is right, as the server does. */
  const withPassword = (init: RequestInit, change: (body: Record<string, string>) => Response): Response => {
    const body = JSON.parse(init.body as string) as Record<string, string>;
    if (server.locked) {
      return Response.json(
        { data: { code: "too_many_attempts" } },
        { status: 429, headers: { "Retry-After": "120" } },
      );
    }
    return body.current_password === CURRENT_PASSWORD
      ? change(body)
      : Response.json({ data: { code: "wrong_password" } }, { status: 400 });
  };

  const answer = (url: URL, init: RequestInit | undefined): Response => {
    const { pathname, searchParams } = url;
    if (server.down.has(pathname)) {
      return Response.json({}, { status: 503 });
    }
    switch (pathname) {
      case "/api/auth/me":
        if (init?.method === "PATCH") {
          Object.assign(profile, JSON.parse(init.body as string));
        }
        return Response.json(profile);
      case "/api/auth/avatar":
        Object.assign(profile, JSON.parse(init!.body as string));
        return Response.json({ avatar: profile.avatar });
      case "/api/auth/username":
        return withPassword(init!, ({ username }) => {
          if (username === takenLogin) {
            return Response.json({ data: { code: "username_taken" } }, { status: 409 });
          }
          return Response.json(Object.assign(profile, { username }));
        });
      case "/api/auth/email":
        return withPassword(init!, ({ email }) => Response.json(Object.assign(profile, { email })));
      case "/api/auth/password":
        return withPassword(init!, () => Response.json({ access_token: "token-2", user: session.user }));
      case "/api/auth/registration":
        return Response.json({ invite_required: false });
      case "/api/my/lessons":
        return Response.json(server.lessons);
      case "/api/my/balance":
        return Response.json(balance());
      case "/api/my/balance/history": {
        const before = Number(searchParams.get("before") ?? Infinity);
        const limit = Number(searchParams.get("limit") ?? HISTORY_PAGE);
        const rows = [...server.history].sort((a, b) => b.id - a.id).filter((row) => row.id < before);
        return Response.json(rows.slice(0, limit));
      }
      case "/api/my/progress":
        if (init?.method === "POST") {
          merge(server.progress, JSON.parse(init.body as string) as Schemas["LessonProgress"][]);
        }
        return Response.json(server.progress);
      case "/api/my/packages":
        return Response.json({
          methods: ["pix"],
          packages: [
            {
              id: 2,
              lesson_kind: "group",
              lessons: 10,
              label: "lessons",
              price_cents: 55000,
              currency: "BRL",
            },
          ],
        });
      case "/api/my/payments":
        return Response.json(server.payments);
      case "/api/projects": {
        const language = searchParams.get("language");
        return Response.json(
          server.projects
            .filter((item) => !language || item.language === language)
            .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at)),
        );
      }
      default: {
        const payment = server.payments.find((item) => pathname === `/api/payments/${item.public_id}`);
        if (payment) {
          return Response.json(payment);
        }
        throw new Error(`Unexpected request: ${pathname}`);
      }
    }
  };

  const fetch = vi.fn<(path: string, init?: RequestInit) => Promise<Response>>(async (url, init) =>
    answer(new URL(url, "http://test.local"), init),
  );
  vi.stubGlobal("fetch", fetch);
  const view = renderRoutes(withStubEditors(routes[0]!.children!), {
    path,
    locale,
    session: guest ? null : session,
    // Runs after the storage is cleared and before the page is drawn
    setupRefresh: () => {
      if (local) {
        localStorage.setItem(
          `mcide:lessons:${session.user.id}`,
          JSON.stringify({ version: 1, lessons: local, free: {} }),
        );
      }
    },
  });
  /** The requests to addresses that start so. */
  const asked = (start: string) => fetch.mock.calls.filter(([url]) => url.startsWith(start));
  return { ...view, session, server, fetch, asked };
}
