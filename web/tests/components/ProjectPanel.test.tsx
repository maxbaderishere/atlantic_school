import { Theme } from "@astryxdesign/core/theme";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, onTestFinished, vi } from "vitest";

import { ProjectPanel } from "../../src/components/ProjectPanel.tsx";
import { defaultThemeSlug, themes } from "../../src/astryx-themes.ts";
import type { ProjectSession, ProjectState } from "../../src/core/shared/project-session.ts";
import { LocaleProvider } from "../../src/shared/i18n.tsx";
import { fakeSession } from "./fake-projects.ts";

function panel(session: ProjectSession | null, state: ProjectState | null) {
  return (
    <Theme theme={themes[defaultThemeSlug]}>
      <LocaleProvider initial="ru">
        <ProjectPanel session={session} state={state} />
      </LocaleProvider>
    </Theme>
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
});
