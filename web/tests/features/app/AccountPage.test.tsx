import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fillIn, UI_TEXT } from "../../../src/core/shared/ui-text.ts";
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
  const change = vi.fn(() => Response.json({ access_token: "token-2", user: session.user }));
  const avatar = vi.fn(() => Response.json({ avatar: "fox" }));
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
      case "/api/auth/password":
        return change();
      case "/api/auth/avatar":
        return avatar();
      case "/api/my/balance/history":
      case "/api/my/progress":
      case "/api/projects":
        return Response.json([]);
      default:
        throw new Error(`Unexpected request: ${path}`);
    }
  });
  vi.stubGlobal("fetch", fetch);
  return { avatar, change, fetch, lessons, session };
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
      await screen.findByText("Максим Петров");
      fireEvent.click(screen.getByRole("button", { name: studio }));
      fireEvent.click(await screen.findByRole("menuitem", { name: editor }));
      expect(await screen.findByText("Editor")).toBeVisible();
      unmount();
    }
  });

  it("previews an avatar, cancels or saves it for the account and header", async () => {
    const { avatar, fetch, session } = mockAccount();
    renderRoutes(accountRoutes, { path: "/account/settings", session });
    const edit = await screen.findByRole("button", { name: "Сменить аватарку" });
    const header = screen.getByRole("button", { name: "Steve" });
    const previous = header.querySelector("img")!.src;
    fireEvent.click(edit);
    const dialog = within(await screen.findByRole("dialog"));
    fireEvent.click(dialog.getByRole("button", { name: "Панда" }));
    fireEvent.click(dialog.getByRole("button", { name: "Отмена" }));
    expect(avatar).not.toHaveBeenCalled();
    expect(header.querySelector("img")!.src).toBe(previous);
    fireEvent.click(edit);
    const reopened = within(await screen.findByRole("dialog"));
    fireEvent.click(reopened.getByRole("button", { name: "Лисёнок" }));
    fireEvent.click(reopened.getByRole("button", { name: "Сохранить" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(avatar).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls.find(([path]) => path === "/api/auth/avatar")?.[1]).toMatchObject({
      method: "PUT",
      body: JSON.stringify({ avatar: "fox" }),
      headers: { Authorization: "Bearer token-1" },
    });
    expect(header.querySelector("img")!.src).not.toBe(previous);
    expect(screen.getByRole("img", { name: "Лисёнок" })).toHaveAttribute(
      "src",
      header.querySelector("img")!.getAttribute("src"),
    );
  });

  it("a failed avatar save keeps the old picture and lets the student retry", async () => {
    const { avatar, session } = mockAccount();
    avatar.mockImplementationOnce(() => Response.json({}, { status: 503 }));
    renderRoutes(accountRoutes, { path: "/account/settings", session });
    fireEvent.click(await screen.findByRole("button", { name: "Сменить аватарку" }));
    const dialog = within(await screen.findByRole("dialog"));
    fireEvent.click(dialog.getByRole("button", { name: "Лисёнок" }));
    const save = dialog.getByRole("button", { name: "Сохранить" });
    fireEvent.click(save);
    expect(await dialog.findByRole("alert")).toHaveTextContent("Не удалось сохранить аватарку");
    expect(screen.getByRole("img", { name: "Ученик" })).toBeVisible();
    fireEvent.click(save);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(avatar).toHaveBeenCalledTimes(2);
  });

  it("opens from the account menu and shows the signed-in profile and lesson status", async () => {
    const { fetch, session } = mockAccount();
    const { router } = renderRoutes(accountRoutes, { session });
    fireEvent.click(await screen.findByRole("button", { name: "Steve" }));
    fireEvent.click(screen.getByRole("menuitem", { name: text.accountTitle }));

    expect(await screen.findByText("Максим Петров")).toBeVisible();
    expect(router.state.location.pathname).toBe("/account");
    fireEvent.click(screen.getByRole("link", { name: text.sectionLessons }));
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
    expect(screen.getByText(local.roleTeacher, { exact: true })).toBeVisible();
  });

  it("validates the confirmation and keeps the current browser signed in after a change", async () => {
    const { change, fetch, session } = mockAccount();
    const { refresh } = renderRoutes(accountRoutes, { path: "/account/settings", session });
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
    renderRoutes(accountRoutes, { path: "/account/settings", session });
    await screen.findByRole("heading", { name: text.accountTitle });
    fillPassword();
    submitPassword();
    expect(await screen.findByText(text.accountWrongPassword)).toBeVisible();
    submitPassword();
    expect(await screen.findByText(fillIn(text.tooManyAttempts, { minutes: 2 }))).toBeVisible();
    expect(session.accessToken).toBe("token-1");
  });
});
