import { fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fillIn, UI_TEXT } from "../../../src/core/shared/ui-text.ts";
import { routes } from "../../../src/routes.tsx";
import { renderRoutes, testSession } from "../../render.tsx";

const text = UI_TEXT.ru;
const accountRoutes = routes[0]!.children!;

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
      },
    ]),
  );
  const change = vi.fn(() => Response.json({ access_token: "token-2", user: session.user }));
  const fetch = vi.fn<(path: string, init?: RequestInit) => Promise<Response>>(async (path) => {
    switch (new URL(path, "http://test.local").pathname) {
      case "/api/auth/me":
        return profile();
      case "/api/my/lessons":
        return lessons();
      case "/api/auth/password":
        return change();
      default:
        throw new Error(`Unexpected request: ${path}`);
    }
  });
  vi.stubGlobal("fetch", fetch);
  return { change, fetch, lessons, session };
}

function fillPassword(confirmation = "new password"): void {
  fireEvent.change(screen.getByLabelText(text.accountCurrentPassword), { target: { value: "old password" } });
  fireEvent.change(screen.getByLabelText(text.accountNewPassword, { exact: true }), {
    target: { value: "new password" },
  });
  fireEvent.change(screen.getByLabelText(text.accountConfirmPassword), { target: { value: confirmation } });
}

function submitPassword(): void {
  fireEvent.click(screen.getByRole("button", { name: text.accountSavePassword }));
}

afterEach(() => vi.unstubAllGlobals());

describe("personal account", () => {
  it("opens from the account menu and shows the signed-in profile and lesson status", async () => {
    const { fetch, session } = mockAccount();
    const { router } = renderRoutes(accountRoutes, { session });
    fireEvent.click(await screen.findByRole("button", { name: "Steve" }));
    fireEvent.click(screen.getByRole("menuitem", { name: text.accountTitle }));

    expect(await screen.findByText("Максим Петров")).toBeVisible();
    expect(await screen.findByText("Alpha")).toBeVisible();
    expect(screen.getByText(`Annie · ${text.lessonStatusCancelled}`)).toBeVisible();
    expect(router.state.location.pathname).toBe("/account");
    const [path, init] = fetch.mock.calls.find(([request]) => request.startsWith("/api/my/lessons?"))!;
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
    renderRoutes(accountRoutes, { path: "/account", session, locale: "pt-br" });

    expect(await screen.findByText(local.panelLoadFailed)).toBeVisible();
    lessons.mockImplementation(() => Response.json([]));
    fireEvent.click(screen.getByRole("button", { name: local.tryAgain }));
    expect(await screen.findByText(local.accountNoLessons)).toBeVisible();
    expect(screen.getByText(local.roleTeacher, { exact: true })).toBeVisible();
  });

  it("validates the confirmation and keeps the current browser signed in after a change", async () => {
    const { change, fetch, session } = mockAccount();
    const { refresh } = renderRoutes(accountRoutes, { path: "/account", session });
    await screen.findByRole("heading", { name: text.accountTitle });
    fillPassword("different");
    submitPassword();
    expect(await screen.findByText(text.passwordsDiffer)).toBeVisible();
    expect(change).not.toHaveBeenCalled();

    fillPassword();
    submitPassword();
    expect(await screen.findByText(text.accountPasswordSaved)).toBeVisible();
    const [, request] = fetch.mock.calls.find(([path]) => path === "/api/auth/password")!;
    expect(request?.body).toBe(
      JSON.stringify({
        current_password: "old password",
        new_password: "new password",
      }),
    );
    expect(session.accessToken).toBe("token-2");
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText(text.accountCurrentPassword)).toHaveValue("");
  });

  it("tells the user about a wrong current password and a subsequent rate limit", async () => {
    const { change, session } = mockAccount("admin");
    change
      .mockImplementationOnce(() => Response.json({ data: { code: "wrong_password" } }, { status: 400 }))
      .mockImplementationOnce(() => Response.json({}, { status: 429, headers: { "Retry-After": "120" } }));
    renderRoutes(accountRoutes, { path: "/account", session });
    await screen.findByRole("heading", { name: text.accountTitle });
    fillPassword();
    submitPassword();
    expect(await screen.findByText(text.accountWrongPassword)).toBeVisible();
    submitPassword();
    expect(await screen.findByText(fillIn(text.tooManyAttempts, { minutes: 2 }))).toBeVisible();
    expect(session.accessToken).toBe("token-1");
  });
});
