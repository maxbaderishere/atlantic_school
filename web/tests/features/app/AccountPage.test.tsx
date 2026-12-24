import { fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UI_TEXT } from "../../../src/core/shared/ui-text.ts";
import { routes } from "../../../src/routes.tsx";
import { renderRoutes, testSession } from "../../render.tsx";

const text = UI_TEXT.ru;
const accountRoutes = routes[0]!.children!;

/** The app's routes with a line in place of the editor at `path`. */
function withStubEditor(list: typeof accountRoutes, path: string): typeof accountRoutes {
  return list.map((route) => {
    if (route.path === path) return { path, element: <p>Editor</p> };
    return route.children ? { ...route, children: withStubEditor(route.children, path) } : route;
  });
}

function mockAccount(role: "student" | "teacher" | "admin" = "student") {
  const session = testSession(role);
  const profile = vi.fn(() => Response.json({ ...session.user, name: "Максим Петров" }));
  const lessons = vi.fn(() =>
    Response.json([
      {
        id: 21,
        group: "Alpha",
        teacher: { name: null, mc_nick: "Annie" },
        starts_at: "2026-12-17T18:00:00Z",
        ends_at: "2026-12-17T19:00:00Z",
        status: "cancelled",
        feedback: "",
      },
    ]),
  );
  const fetch = vi.fn<(path: string, init?: RequestInit) => Promise<Response>>(async (path) => {
    switch (new URL(path, "http://test.local").pathname) {
      case "/api/auth/me":
        return profile();
      case "/api/my/lessons":
        return lessons();
      case "/api/my/balance":
        return Response.json({
          tracked: false,
          group: { left: 0, low: false, used: false },
          individual: { left: 0, low: false, used: false },
        });
      case "/api/my/balance/history":
      case "/api/my/progress":
      case "/api/projects":
        return Response.json([]);
      default:
        throw new Error(`Unexpected request: ${path}`);
    }
  });
  vi.stubGlobal("fetch", fetch);
  return { fetch, lessons, session };
}

afterEach(() => vi.unstubAllGlobals());

describe("personal account", () => {
  it("opens each editor from the studio without going through the home page", async () => {
    for (const [locale, studio, editor, path] of [
      ["ru", "Студия", "McConstructor", "/blocks"],
      ["pt-br", "Estúdio", "Python Minecraft", "/ide"],
    ] as const) {
      const { session } = mockAccount();
      const { unmount } = renderRoutes(withStubEditor(accountRoutes, path), {
        path: "/account",
        locale,
        session,
      });
      await screen.findByRole("heading", { name: "Максим Петров" });
      fireEvent.click(screen.getByRole("button", { name: studio }));
      fireEvent.click(await screen.findByRole("menuitem", { name: editor }));
      expect(await screen.findByText("Editor")).toBeVisible();
      unmount();
    }
  });

  it("opens from the account menu and shows the signed-in profile and lesson status", async () => {
    const { fetch, session } = mockAccount();
    const { router } = renderRoutes(accountRoutes, { session });
    fireEvent.click(await screen.findByRole("button", { name: "Steve" }));
    fireEvent.click(screen.getByRole("menuitem", { name: text.accountProfile }));

    expect(await screen.findByRole("heading", { name: "Максим Петров" })).toBeVisible();
    expect(router.state.location.pathname).toBe("/account/profile");
    fireEvent.click(screen.getByRole("link", { name: text.homeSchedule }));
    expect(await screen.findByText("Alpha")).toBeVisible();
    expect(screen.getByText(`Annie · ${text.lessonStatusCancelled}`)).toBeVisible();
    const [path, init] = fetch.mock.calls.findLast(([request]) => request.startsWith("/api/my/lessons?"))!;
    const params = new URL(path, "http://test.local").searchParams;
    expect(new Date(params.get("to")!).getTime()).toBeGreaterThan(new Date(params.get("from")!).getTime());
    expect(init?.headers).toMatchObject({ Authorization: "Bearer token-1" });
  });

  it("sends a guest opening the account to sign in first", async () => {
    const { router } = renderRoutes(accountRoutes, { path: "/account" });
    await screen.findByRole("heading", { name: text.loginTitle });
    expect(router.state.location.search).toBe("?next=%2Faccount");
  });

  it("shows a localized empty schedule to a teacher and retries on failure", async () => {
    const { lessons, session } = mockAccount("teacher");
    lessons.mockImplementation(() => Response.json({}, { status: 503 }));
    const local = UI_TEXT["pt-br"];
    renderRoutes(accountRoutes, { path: "/account/lessons", session, locale: "pt-br" });

    expect(await screen.findByText(local.panelLoadFailed)).toBeVisible();
    lessons.mockImplementation(() => Response.json([]));
    fireEvent.click(screen.getByRole("button", { name: local.tryAgain }));
    expect(await screen.findByText(local.accountNoLessons)).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: local.homeSchedule })).toBeVisible();
  });
});
