import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderRoutes, testSession } from "../../render.tsx";

// renderRoutes puts every page under AppLayout, so the header is the app's own.
const PAGES = [
  { path: "/", element: <p>Home page</p> },
  { path: "/login", element: <p>Login page</p> },
  { path: "/other", element: <p>Other page</p> },
  { path: "/teacher", element: <p>Teacher page</p> },
];

describe("AppHeader", () => {
  it.fails("switches between editors and offers the same staff destinations in the studio", async () => {
    renderRoutes(
      [
        ...PAGES,
        { path: "/blocks", element: <p>Blocks editor</p> },
        { path: "/ide", element: <p>Python editor</p> },
      ],
      { path: "/blocks?lesson=beacon", session: testSession("teacher") },
    );
    await screen.findByRole("button", { name: "Steve" });
    fireEvent.click(screen.getByRole("button", { name: "McConstructor" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Python Minecraft" }));
    expect(await screen.findByText("Python editor")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Python MC" }));
    expect(await screen.findByRole("menuitem", { name: "Галерея" })).toHaveAttribute("href", "/gallery");
    expect(screen.getByRole("menuitem", { name: "Панель учителя" })).toHaveAttribute("href", "/teacher");
    fireEvent.click(screen.getByRole("menuitem", { name: "McConstructor" }));
    expect(await screen.findByText("Blocks editor")).toBeVisible();
  });

  it("signed in: the school leads home and the account menu has the nick", async () => {
    renderRoutes(PAGES, { path: "/other", session: testSession() });
    const nick = await screen.findByRole("button", { name: /Steve/ });
    expect(nick).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Войти" })).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: "Atlantic School" }));
    expect(await screen.findByText("Home page")).toBeTruthy();
  });

  it("signed out: the language and Sign in, which opens the login page", async () => {
    renderRoutes(PAGES, { path: "/other" });
    expect(await screen.findByRole("combobox", { name: /Язык/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("link", { name: "Войти" }));
    expect(await screen.findByText("Login page")).toBeTruthy();
  });

  it("on the login page itself there is no Sign in, only the language", async () => {
    renderRoutes(PAGES, { path: "/login" });
    expect(await screen.findByRole("combobox", { name: /Язык/ })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Войти" })).toBeNull();
  });

  it("while the session is checked the account end stays empty", () => {
    renderRoutes(PAGES, {
      path: "/other",
      setupRefresh: (refresh) => refresh.mockImplementation(() => new Promise(() => {})),
    });
    expect(screen.getByRole("link", { name: "Atlantic School" })).toBeTruthy();
    expect(screen.queryByRole("combobox", { name: /Язык/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Steve/ })).toBeNull();
  });

  it("a teacher and an admin see the panel link, it takes the place of the links to the modes", async () => {
    for (const role of ["teacher", "admin"] as const) {
      const { unmount } = renderRoutes(PAGES, { path: "/other", session: testSession(role) });
      fireEvent.click(await screen.findByRole("link", { name: "Панель учителя" }));
      expect(await screen.findByText("Teacher page")).toBeTruthy();
      expect(screen.queryByRole("link", { name: "McConstructor" })).toBeNull();
      expect(screen.queryByRole("link", { name: /Python/ })).toBeNull();
      unmount();
    }
  });

  it("a student does not see the panel link", async () => {
    renderRoutes(PAGES, { path: "/other", session: testSession("student") });
    await screen.findByRole("button", { name: /Steve/ });
    expect(screen.queryByRole("link", { name: "Панель учителя" })).toBeNull();
  });

  it("a guest does not see the panel link", async () => {
    renderRoutes(PAGES, { path: "/other" });
    await screen.findByRole("combobox", { name: /Язык/ });
    expect(screen.queryByRole("link", { name: "Панель учителя" })).toBeNull();
  });
});
