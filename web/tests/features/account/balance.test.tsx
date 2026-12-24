// The lesson balance in the personal account, the past lessons and what the teacher wrote about them
// (docs/PLAN_school_account_tasks.md, group B). Mounted through the app's routes, so the tests stay
// when the page moves to features/account.
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { components } from "../../../src/api/schema.ts";
import type { Locale } from "../../../src/core/shared/locale.ts";
import { uiText } from "../../../src/core/shared/ui-text.ts";
import { balanceLines } from "../../../src/features/account/balance-text.ts";
import { routes } from "../../../src/routes.tsx";
import { renderRoutes, testSession } from "../../render.tsx";

type Schemas = components["schemas"];
type Balance = Schemas["Balance"];
type MyLesson = Schemas["MyLesson"];
type Role = "student" | "teacher" | "admin";

const DAY_MS = 86_400_000;
const accountRoutes = routes[0]!.children!;

/** The balance of the server: a kind that is named has entries, one that is not has none. */
function balance(left: { group?: number; individual?: number } = {}): Balance {
  const of = (value: number | undefined) => ({
    left: value ?? 0,
    low: value !== undefined && value <= 2,
    used: value !== undefined,
  });
  const group = of(left.group);
  const individual = of(left.individual);
  return { tracked: group.used || individual.used, group, individual };
}

/** A lesson of the student, `days` from now; negative is over. */
function lesson(id: number, group: string, days: number, extra: Partial<MyLesson> = {}): MyLesson {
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

function open({
  role = "student",
  locale = "ru",
  left = {},
  lessons = [lesson(21, "Alpha", 3)],
  balanceFails = false,
  path = "/account/payments",
}: {
  role?: Role;
  locale?: Locale;
  left?: { group?: number; individual?: number };
  lessons?: MyLesson[];
  /** The balance answers 503 until the test changes `balanceAnswer`. */
  balanceFails?: boolean;
  path?: string;
} = {}) {
  const session = testSession(role);
  const balanceAnswer = vi.fn(() =>
    balanceFails ? Response.json({}, { status: 503 }) : Response.json(balance(left)),
  );
  const fetch = vi.fn<(path: string, init?: RequestInit) => Promise<Response>>(async (url) => {
    switch (new URL(url, "http://test.local").pathname) {
      case "/api/auth/me":
        return Response.json({ ...session.user, name: "Максим Петров" });
      case "/api/my/lessons":
        return Response.json(lessons);
      case "/api/my/balance":
        return balanceAnswer();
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
      case "/api/my/balance/history":
      case "/api/my/progress":
      case "/api/projects":
        return Response.json([]);
      default:
        throw new Error(`Unexpected request: ${url}`);
    }
  });
  vi.stubGlobal("fetch", fetch);
  const view = renderRoutes(accountRoutes, { path, session, locale });
  return { ...view, balanceAnswer, fetch };
}

/** True when `later` comes after `earlier` on the page. */
const follows = (earlier: Node, later: Node): boolean =>
  (earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

afterEach(() => vi.unstubAllGlobals());

describe("lesson balance in the account", () => {
  it("shows the lessons left of a kind with entries, the rule, and nothing of the other", async () => {
    open({ left: { group: 5 } });
    expect(await screen.findByText("Групповые уроки: осталось 5")).toBeVisible();
    expect(screen.getByText("Баланс уроков")).toBeVisible();
    expect(
      screen.getByText("Урок списывается после занятия. Если ты не был на уроке, он остаётся."),
    ).toBeVisible();
    expect(screen.queryByText(/Индивидуальные уроки/)).toBeNull();
    expect(screen.queryByText("Осталось мало уроков")).toBeNull();
  });

  it("shows both kinds and warns only about the one that is running out", async () => {
    open({ left: { group: 1, individual: 5 } });
    expect(await screen.findByText("Групповые уроки: остался 1")).toBeVisible();
    expect(screen.getByText("Индивидуальные уроки: осталось 5")).toBeVisible();
    expect(screen.getAllByText("Осталось мало уроков")).toHaveLength(1);
  });

  it("warns at two lessons and at none, not at three", async () => {
    for (const [left, warns] of [
      [3, false],
      [2, true],
      [0, true],
    ] as const) {
      const { unmount } = open({ left: { individual: left } });
      expect(await screen.findByText(`Индивидуальные уроки: осталось ${left}`)).toBeVisible();
      expect(screen.queryAllByText("Осталось мало уроков")).toHaveLength(warns ? 1 : 0);
      unmount();
    }
  });

  it("says a debt in words, without the warning about few lessons", async () => {
    for (const [left, line] of [
      [-1, "Групповые уроки: 1 урок пока не оплачен"],
      [-2, "Групповые уроки: 2 урока пока не оплачены"],
      [-5, "Групповые уроки: 5 уроков пока не оплачены"],
    ] as const) {
      const { unmount } = open({ left: { group: left } });
      expect(await screen.findByText(line)).toBeVisible();
      expect(screen.queryByText("Осталось мало уроков")).toBeNull();
      unmount();
    }
  });

  it("speaks Portuguese about what is left", async () => {
    open({ locale: "pt-br", left: { group: 5, individual: 1 } });
    expect(await screen.findByText("Aulas em grupo: restam 5")).toBeVisible();
    expect(screen.getByText("Aulas individuais: resta 1")).toBeVisible();
    expect(screen.getByText("Saldo de aulas")).toBeVisible();
    expect(screen.getByText("Restam poucas aulas")).toBeVisible();
    expect(
      screen.getByText("A aula é descontada depois de acontecer. Se você faltou, ela continua no saldo."),
    ).toBeVisible();
  });

  it("speaks Portuguese about a debt", async () => {
    open({ locale: "pt-br", left: { group: -1, individual: -2 } });
    expect(await screen.findByText("Aulas em grupo: 1 aula ainda não foi paga")).toBeVisible();
    expect(screen.getByText("Aulas individuais: 2 aulas ainda não foram pagas")).toBeVisible();
    expect(screen.queryByText("Restam poucas aulas")).toBeNull();
  });

  it("shows no block at all to a student whose lessons are not counted", async () => {
    const { balanceAnswer } = open();
    await waitFor(() => expect(balanceAnswer).toHaveBeenCalled());
    expect(await screen.findByText("Купить уроки")).toBeVisible();
    expect(screen.queryByText("Баланс уроков")).toBeNull();
    expect(screen.queryByText(/уроки:/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Попробовать ещё раз" })).toBeNull();
  });

  it("keeps the rest of the account when the balance cannot be loaded, and retries", async () => {
    const { balanceAnswer } = open({ balanceFails: true });
    const retry = await screen.findByRole("button", { name: "Попробовать ещё раз" });
    expect(screen.getAllByRole("button", { name: "Попробовать ещё раз" })).toHaveLength(1);
    expect(await screen.findByText("Купить уроки")).toBeVisible();

    balanceAnswer.mockImplementation(() => Response.json(balance({ group: 4 })));
    fireEvent.click(retry);
    expect(await screen.findByText("Групповые уроки: осталось 4")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Попробовать ещё раз" })).toBeNull();
  });

  it("does not ask a teacher or an admin for a balance", async () => {
    for (const role of ["teacher", "admin"] as const) {
      const { balanceAnswer, unmount } = open({ role, left: { group: 5 }, path: "/account/lessons" });
      expect(await screen.findByText("Alpha")).toBeVisible();
      expect(balanceAnswer).not.toHaveBeenCalled();
      expect(screen.queryByText("Баланс уроков")).toBeNull();
      unmount();
    }
  });
});

describe("the balance in words", () => {
  const words = (left: number, locale: Locale) =>
    balanceLines(balance({ group: left }), locale, uiText(locale)).map((line) => line.text);

  it.each([
    [0, "осталось 0", "restam 0"],
    [1, "остался 1", "resta 1"],
    [2, "осталось 2", "restam 2"],
    [11, "осталось 11", "restam 11"],
    [21, "остался 21", "restam 21"],
    [-11, "11 уроков пока не оплачены", "11 aulas ainda não foram pagas"],
    [-21, "21 урок пока не оплачен", "21 aulas ainda não foram pagas"],
    [-22, "22 урока пока не оплачены", "22 aulas ainda não foram pagas"],
  ])("says %i in both languages", (left, ru, pt) => {
    expect(words(left, "ru")).toEqual([`Групповые уроки: ${ru}`]);
    expect(words(left, "pt-br")).toEqual([`Aulas em grupo: ${pt}`]);
  });
});

describe("past lessons in the account", () => {
  const LESSONS = "/account/lessons";
  const older = () => lesson(1, "Older", -10);
  const newer = () => lesson(2, "Newer", -2);
  const upcoming = () => lesson(3, "Upcoming", 3);

  it("asks for 60 days back and 30 ahead at once and lists past lessons apart, newest first", async () => {
    const { fetch } = open({ path: LESSONS, lessons: [older(), newer(), upcoming()] });
    const heading = await screen.findByText("Прошедшие уроки");
    const [first, second, next] = ["Newer", "Older", "Upcoming"].map((name) => screen.getByText(name));
    expect(follows(heading, first!)).toBe(true);
    expect(follows(first!, second!)).toBe(true);
    expect(follows(next!, heading)).toBe(true);

    const asked = fetch.mock.calls.filter(([path]) => path.startsWith("/api/my/lessons?"));
    expect(asked).not.toHaveLength(0);
    for (const [path] of asked) {
      const params = new URL(path, "http://test.local").searchParams;
      const days = (name: string) => (new Date(params.get(name)!).getTime() - Date.now()) / DAY_MS;
      expect(Math.round(days("from"))).toBe(-60);
      expect(Math.round(days("to"))).toBe(30);
    }
  });

  it("has no heading of past lessons while there are none", async () => {
    open({ path: LESSONS, lessons: [upcoming()] });
    expect(await screen.findByText("Upcoming")).toBeVisible();
    expect(screen.queryByText("Прошедшие уроки")).toBeNull();
  });

  it("shows under a past lesson what was done at it, as plain text", async () => {
    open({
      path: LESSONS,
      lessons: [older(), lesson(2, "Newer", -2, { feedback: "<b>Строили дом</b>" })],
    });
    expect(await screen.findByText(/<b>Строили дом<\/b>/)).toBeVisible();
    // A lesson without a text has no label
    expect(screen.getAllByText(/Что мы сделали на уроке/)).toHaveLength(1);
    expect(screen.queryByText(/Отзыв/)).toBeNull();
    expect(document.querySelector("b")).toBeNull();
  });

  it("names the past lessons and their text in Portuguese", async () => {
    open({ path: LESSONS, locale: "pt-br", lessons: [lesson(2, "Newer", -2, { feedback: "Casa pronta" })] });
    expect(await screen.findByText("Aulas anteriores")).toBeVisible();
    expect(screen.getByText(/O que fizemos na aula/)).toBeVisible();
    expect(screen.getByText(/Casa pronta/)).toBeVisible();
  });
});
