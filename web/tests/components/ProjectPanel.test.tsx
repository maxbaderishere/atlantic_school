import { Theme } from "@astryxdesign/core/theme";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Link, RouterProvider, createMemoryRouter } from "react-router";
import { describe, expect, it, onTestFinished, vi } from "vitest";

import { ProjectPanel } from "../../src/components/ProjectPanel.tsx";
import { ProjectStatus } from "../../src/components/ProjectStatus.tsx";
import { defaultThemeSlug, themes } from "../../src/astryx-themes.ts";
import type { ProjectSession, ProjectState } from "../../src/core/shared/project-session.ts";
import { LocaleProvider } from "../../src/shared/i18n.tsx";
import { renderRoutes } from "../render.tsx";
import { fakeSession } from "./fake-projects.ts";

function panel(session: ProjectSession | null, state: ProjectState | null) {
  // useBlocker needs a data router
  const router = createMemoryRouter([
    {
      path: "/",
      element: (
        <>
          <ProjectStatus state={state} />
          <ProjectPanel session={session} state={state} />
        </>
      ),
    },
  ]);
  return (
    <Theme theme={themes[defaultThemeSlug]}>
      <LocaleProvider initial="ru">
        <RouterProvider router={router} />
      </LocaleProvider>
    </Theme>
  );
}

/** The panel on a page of the app: the school's link in the main header (AppHeader) leads home. */
function editorWithLink(session: ProjectSession) {
  return renderRoutes(
    [
      {
        path: "/editor",
        element: <ProjectPanel session={session} state={session.state()} />,
      },
      { path: "/", element: <p>Home page</p> },
    ],
    { path: "/editor" },
  );
}

describe("ProjectPanel", () => {
  it("new work is untitled and not saved", async () => {
    const { session } = fakeSession();
    await session.start();
    render(panel(session, session.state()));
    expect(screen.getByRole("button", { name: /Без названия/ })).toBeTruthy();
    expect(screen.getByText("Не сохранено")).toBeTruthy();
  });

  it("Ctrl+S on new work asks for a name", async () => {
    const { session } = fakeSession();
    await session.start();
    render(panel(session, session.state()));
    fireEvent.keyDown(window, { code: "KeyS", ctrlKey: true });
    expect(await screen.findByLabelText("Название")).toBeTruthy();
  });

  it("a failed save says why", async () => {
    const { session } = fakeSession();
    await session.start();
    const state: ProjectState = {
      project: { id: 1, name: "Дом" },
      status: "error",
      error: Object.assign(new Error("x"), { code: "network" }),
    };
    render(panel(session, state));
    const status = screen.getByText("Не сохранено");
    fireEvent.mouseEnter(status);
    fireEvent.focus(status);
    expect(await screen.findByText("Не сохранилось: Нет связи с сервером.")).toBeTruthy();
  });

  it("before a session the menu is disabled", () => {
    render(panel(null, null));
    expect(screen.getByRole("button", { name: /Без названия/ }).getAttribute("aria-disabled")).toBe("true");
  });

  it("Ctrl+S on a named project saves it without asking", async () => {
    const { session, editor, api } = fakeSession();
    await session.start();
    await session.saveAs("Дом");
    editor.type("new");
    render(panel(session, session.state()));
    fireEvent.keyDown(window, { code: "KeyS", ctrlKey: true });
    await waitFor(() =>
      expect(api.calls).toContainEqual([
        "update",
        1,
        { data: { format: "python", version: 1, files: { "main.py": "new" } }, revision: 1 },
      ]),
    );
    expect(screen.queryByLabelText("Название")).toBeNull();
    expect(session.state().status).toBe("saved");
  });

  it("New project asks before losing unsaved work", async () => {
    const { session, editor } = fakeSession();
    await session.start();
    editor.type("mine");
    render(panel(session, session.state()));
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    onTestFinished(() => confirm.mockRestore());
    fireEvent.click(screen.getByRole("button", { name: /Без названия/ }));
    const item = await screen.findByRole("menuitem", { name: "Новый проект" });
    await act(async () => fireEvent.click(item));
    expect(confirm).toHaveBeenCalledWith("Эта программа не сохранена и пропадёт. Продолжить?");
    expect(editor.text).toBe("mine");
  });

  it("leaving the page asks only when there is unsaved work", async () => {
    const { session, editor } = fakeSession();
    await session.start();
    render(panel(session, session.state()));
    const clean = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);
    editor.type("mine");
    const dirty = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);
  });

  it("a link inside the app with unsaved work asks and stays when refused", async () => {
    const { session, editor } = fakeSession();
    await session.start();
    editor.type("mine");
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    onTestFinished(() => confirm.mockRestore());
    const { router } = editorWithLink(session);
    fireEvent.click(await screen.findByRole("link", { name: "Atlantic School" }));
    await waitFor(() =>
      expect(confirm).toHaveBeenCalledWith("Эта программа не сохранена и пропадёт. Продолжить?"),
    );
    expect(router.state.location.pathname).toBe("/editor");
    expect(screen.queryByText("Home page")).toBeNull();
  });

  it("a link inside the app with unsaved work leaves when confirmed", async () => {
    const { session, editor } = fakeSession();
    await session.start();
    editor.type("mine");
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    onTestFinished(() => confirm.mockRestore());
    editorWithLink(session);
    fireEvent.click(await screen.findByRole("link", { name: "Atlantic School" }));
    expect(await screen.findByText("Home page")).toBeTruthy();
    expect(confirm).toHaveBeenCalledTimes(1);
  });

  it("a link inside the app leaves without a question when the work is saved", async () => {
    const { session, editor } = fakeSession();
    await session.start();
    await session.saveAs("Дом");
    editor.type("new");
    await session.save();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    onTestFinished(() => confirm.mockRestore());
    editorWithLink(session);
    fireEvent.click(await screen.findByRole("link", { name: "Atlantic School" }));
    expect(await screen.findByText("Home page")).toBeTruthy();
    expect(confirm).not.toHaveBeenCalled();
  });

  it("a link to the same page with unsaved work does not ask", async () => {
    const { session, editor } = fakeSession();
    await session.start();
    editor.type("mine");
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    onTestFinished(() => confirm.mockRestore());
    const { router } = renderRoutes(
      [
        {
          path: "/editor",
          element: (
            <>
              <ProjectPanel session={session} state={session.state()} />
              <Link to="/editor?tab=2">Same page</Link>
            </>
          ),
        },
      ],
      { path: "/editor" },
    );
    fireEvent.click(await screen.findByRole("link", { name: "Same page" }));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(confirm).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe("/editor");
    expect(router.state.location.search).toBe("?tab=2");
  });
});
