// Scenarios of the lesson mode: the project of a lesson.
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, onTestFinished, vi } from "vitest";

import { fixtureLessons } from "./lesson-fixtures.ts";
import { lessonPanel, openPicker, setupLessons, toolbar } from "./lesson-setup.tsx";

describe("lesson project", () => {
  it("a continuation opened first uses the original starter and keeps edits between lessons", async () => {
    const original = fixtureLessons().find((lesson) => lesson.id === "loops")!;
    const next = {
      ...original,
      id: "more",
      projectLesson: original.id,
      starter: null,
      title: { ru: "Продолжение", "pt-br": "Continuação" },
    };
    const { api, editor, router } = setupLessons({ path: "/ide?lesson=more", lessons: [original, next] });
    await within(await toolbar()).findByRole("button", { name: /Циклы/ });
    expect(editor.text).toBe("# loops");
    act(() => editor.type("# my work"));
    await act(() => router.navigate("/ide?lesson=loops"));
    await within(await lessonPanel()).findByText("Циклы");
    await act(() => router.navigate("/ide?lesson=more"));
    await within(await lessonPanel()).findByText("Продолжение");
    expect(api.calls.filter(([kind]) => kind === "create")).toHaveLength(1);
    expect(editor.text).toBe("# my work");
  });

  it("the first visit of a lesson makes its project with the starter program", async () => {
    const { api, editor } = setupLessons({ path: "/ide?lesson=loops" });
    const bar = await toolbar();
    await within(bar).findByRole("button", { name: /Циклы/ });
    expect(editor.text).toBe("# loops");
    expect(api.calls.filter(([kind]) => kind === "create")).toEqual([["create", "Циклы"]]);
  });

  it("a lesson without a starter program starts its project like a new one", async () => {
    const { api, editor } = setupLessons({ path: "/ide?lesson=first-steps" });
    const bar = await toolbar();
    await within(bar).findByRole("button", { name: /Первые шаги/ });
    expect(editor.text).toBe("start");
    expect(api.calls.filter(([kind]) => kind === "create")).toEqual([["create", "Первые шаги"]]);
  });

  it("the next visit of a lesson opens the same project", async () => {
    const { api, editor } = setupLessons({ path: "/ide?lesson=loops" });
    const bar = await toolbar();
    await within(bar).findByRole("button", { name: /Циклы/ });

    const free = await openPicker();
    fireEvent.click(within(free).getByText("Свободный режим"));
    await within(await toolbar()).findByRole("button", { name: /Без названия/ });

    const dialog = await openPicker();
    fireEvent.click(within(dialog).getByText("Циклы"));
    await within(await toolbar()).findByRole("button", { name: /Циклы/ });

    expect(api.calls.filter(([kind]) => kind === "create")).toHaveLength(1);
    expect(editor.text).toBe("# loops");
  });

  it("leaving the lesson brings back the project open before it", async () => {
    const { editor, router } = setupLessons({
      projects: [{ id: 101, name: "Дом", text: "house" }],
      remembered: 101,
    });
    await within(await toolbar()).findByRole("button", { name: /Дом/ });

    const lessons = await openPicker();
    fireEvent.click(within(lessons).getByText("Циклы"));
    await within(await toolbar()).findByRole("button", { name: /Циклы/ });
    expect(editor.text).toBe("# loops");

    const free = await openPicker();
    fireEvent.click(within(free).getByText("Свободный режим"));
    await within(await toolbar()).findByRole("button", { name: /Дом/ });

    expect(editor.text).toBe("house");
    expect(router.state.location.search).toBe("");
  });

  it("a deleted lesson project is made again", async () => {
    const { api, editor } = setupLessons({ path: "/ide?lesson=loops" });
    const bar = await toolbar();
    await within(bar).findByRole("button", { name: /Циклы/ });

    const free = await openPicker();
    fireEvent.click(within(free).getByText("Свободный режим"));
    await within(await toolbar()).findByRole("button", { name: /Без названия/ });

    const id = [...api.projects.values()].find((p) => p.name === "Циклы")!.id;
    api.projects.delete(id);

    const dialog = await openPicker();
    fireEvent.click(within(dialog).getByText("Циклы"));
    await within(await toolbar()).findByRole("button", { name: /Циклы/ });

    expect(api.calls.filter(([kind]) => kind === "create")).toHaveLength(2);
    expect(editor.text).toBe("# loops");
  });

  it("unsaved work asks before a lesson opens", async () => {
    const { api, editor, router } = setupLessons();
    await within(await toolbar()).findByRole("button", { name: /Без названия/ });
    act(() => editor.type("my work"));
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    onTestFinished(() => confirm.mockRestore());

    const dialog = await openPicker();
    fireEvent.click(within(dialog).getByText("Циклы"));

    await waitFor(() =>
      expect(confirm).toHaveBeenCalledWith("Эта программа не сохранена и пропадёт. Продолжить?"),
    );
    expect(screen.queryByRole("complementary", { name: "Урок" })).toBeNull();
    expect(editor.text).toBe("my work");
    expect(api.calls.filter(([kind]) => kind === "create")).toHaveLength(0);
    expect(router.state.location.search).toBe("");
  });

  it("leaving a lesson asks before an unsaved new project is lost", async () => {
    const { editor, router } = setupLessons({ path: "/ide?lesson=loops" });
    const bar = await toolbar();
    await within(bar).findByRole("button", { name: /Циклы/ });

    fireEvent.click(within(bar).getByRole("button", { name: /Циклы/ }));
    const item = await screen.findByRole("menuitem", { name: "Новый проект" });
    await act(async () => fireEvent.click(item));
    await within(await toolbar()).findByRole("button", { name: /Без названия/ });

    act(() => editor.type("my new idea"));
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    onTestFinished(() => confirm.mockRestore());

    const free = await openPicker();
    fireEvent.click(within(free).getByText("Свободный режим"));

    expect(confirm).toHaveBeenCalledTimes(1);
    expect(confirm).toHaveBeenCalledWith("Эта программа не сохранена и пропадёт. Продолжить?");
    expect(editor.text).toBe("my new idea");
    expect(router.state.location.search).toBe("?lesson=loops");
  });

  it("going to a lesson by the address asks before unsaved work is lost", async () => {
    const { api, editor, router } = setupLessons();
    await within(await toolbar()).findByRole("button", { name: /Без названия/ });
    act(() => editor.type("my work"));
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    onTestFinished(() => confirm.mockRestore());

    await act(() => router.navigate("/ide?lesson=loops"));

    expect(confirm).toHaveBeenCalledTimes(1);
    expect(confirm).toHaveBeenCalledWith("Эта программа не сохранена и пропадёт. Продолжить?");
    expect(editor.text).toBe("my work");
    expect(api.calls.filter(([kind]) => kind === "create")).toHaveLength(0);
    expect(router.state.location.search).toBe("");
    expect(screen.queryByRole("complementary", { name: "Урок" })).toBeNull();
  });

  it("a taken project name gets a number", async () => {
    const { api } = setupLessons({
      path: "/ide?lesson=loops",
      projects: [{ id: 101, name: "Циклы", text: "mine" }],
    });
    await within(await toolbar()).findByRole("button", { name: /Циклы \(2\)/ });

    expect(api.calls.filter(([kind]) => kind === "create")).toEqual([["create", "Циклы (2)"]]);
  });

  it("leaving a lesson brings back the project open when it was entered", async () => {
    // A stale record of a free project from an earlier visit: it must not win over the entered project.
    const { editor } = setupLessons({
      projects: [
        { id: 101, name: "Дом", text: "house" },
        { id: 102, name: "Замок", text: "castle" },
      ],
      remembered: 102,
      storage: {
        "mcide:lessons:user-1": JSON.stringify({
          version: 1,
          lessons: {},
          free: { python: { projectId: 101 } },
        }),
      },
    });
    await within(await toolbar()).findByRole("button", { name: /Замок/ });

    const lessons = await openPicker();
    fireEvent.click(within(lessons).getByText("Первые шаги"));
    await within(await toolbar()).findByRole("button", { name: /Первые шаги/ });

    const free = await openPicker();
    fireEvent.click(within(free).getByText("Свободный режим"));
    await within(await toolbar()).findByRole("button", { name: /Замок/ });

    expect(editor.text).toBe("castle");
  });

  it("a lesson project that does not open shows why", async () => {
    const { api } = setupLessons({
      path: "/ide?lesson=loops",
      projects: [{ id: 101, name: "Циклы", text: "# loops" }],
      storage: {
        "mcide:lessons:user-1": JSON.stringify({
          version: 1,
          lessons: { loops: { done: [], hints: {}, projectId: 101 } },
          free: {},
        }),
      },
    });
    // The server does not answer for the lesson project: the request fails without a status.
    vi.spyOn(api.api, "get").mockRejectedValue(Object.assign(new Error("offline"), { status: 0 }));

    const lessons = await lessonPanel();
    await within(lessons).findByText(/^Проект урока не открылся/);
  });

  it("the lesson project error follows the language and says it once", async () => {
    const { api } = setupLessons({
      path: "/ide?lesson=loops",
      projects: [{ id: 101, name: "Циклы", text: "# loops" }],
      storage: {
        "mcide:lessons:user-1": JSON.stringify({
          version: 1,
          lessons: { loops: { done: [], hints: {}, projectId: 101 } },
          free: {},
        }),
      },
    });
    // The server does not answer for the lesson project: the request fails without a status.
    vi.spyOn(api.api, "get").mockRejectedValue(Object.assign(new Error("offline"), { status: 0 }));

    const lessons = await lessonPanel();
    await within(lessons).findByText(/^Проект урока не открылся/);
    const text = lessons.textContent ?? "";
    expect(text.split("Проект урока не открылся")).toHaveLength(2);
    expect(text).not.toContain("Проект не открылся");

    fireEvent.click(await screen.findByRole("button", { name: /Steve/ }));
    fireEvent.click(await screen.findByRole("menuitemradio", { name: /Português/ }));
    const panelPt = await lessonPanel("Lição");
    await within(panelPt).findByText(/^O projeto da lição não abriu: /);
  });
});
