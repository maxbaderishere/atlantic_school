import { fireEvent, screen, within } from "@testing-library/react";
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
  it("switches between editors and offers the same staff destinations in the studio", async () => {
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

/** What the header holds, by name: the school, the buttons and any other link. */
async function headerControls(): Promise<string[]> {
  await screen.findByRole("button", { name: "Steve" });
  const header = screen.getByRole("link", { name: "Atlantic School" }).closest("nav")!;
  return [...within(header).getAllByRole("link"), ...within(header).getAllByRole("button")].map(
    (control) => control.getAttribute("aria-label") ?? control.textContent!,
  );
}

describe("one frame on every page", () => {
  const FRAMED = [
    ...PAGES,
    { path: "/account/settings", element: <p>Settings page</p> },
    { path: "/account/lessons", element: <p>Lessons page</p> },
    { path: "/gallery", element: <p>Gallery page</p> },
    { path: "/gallery/:id", element: <p>Gallery project</p> },
    { path: "/teacher/groups", element: <p>Groups page</p> },
    { path: "/blocks", element: <p>Blocks editor</p> },
  ];

  it.fails("a teacher who goes from the home page to the panel keeps the same header", async () => {
    renderRoutes(FRAMED, { path: "/", session: testSession("teacher") });
    const home = await headerControls();
    expect(home).toContain("Язык: Русский");
    for (const [link, page] of [
      ["Панель учителя", "Teacher page"],
      ["Галерея", "Gallery page"],
      ["Настройки", "Settings page"],
    ] as const) {
      fireEvent.click(await screen.findByRole("link", { name: link }));
      expect(await screen.findByText(page)).toBeVisible();
      expect(await headerControls()).toEqual(home);
    }
  });

  it.fails("the side menu stays on every page and marks the open one", async () => {
    for (const [path, name] of [
      ["/", "Главная"],
      ["/account/lessons", "Расписание"],
      ["/account/settings", "Настройки"],
      ["/gallery/7", "Галерея"],
      ["/teacher/groups", "Панель учителя"],
    ] as const) {
      const { unmount } = renderRoutes(FRAMED, { path, session: testSession("teacher") });
      expect(await screen.findByRole("link", { name })).toHaveAttribute("aria-current", "page");
      const open = screen.getAllByRole("link").filter((link) => link.getAttribute("aria-current") === "page");
      expect(open).toHaveLength(1);
      unmount();
    }
  });

  it.fails("an editor keeps the header and adds the studio to it, without the side menu", async () => {
    const { unmount } = renderRoutes(FRAMED, { path: "/", session: testSession() });
    const home = await headerControls();
    unmount();
    renderRoutes(FRAMED, { path: "/blocks", session: testSession() });
    const editor = await headerControls();
    expect(editor).toEqual(expect.arrayContaining(home));
    expect(editor.filter((name) => !home.includes(name))).toEqual(["McConstructor"]);
    expect(screen.queryByRole("link", { name: "Настройки" })).toBeNull();
  });
});
