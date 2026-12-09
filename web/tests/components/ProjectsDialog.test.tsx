import { Theme } from "@astryxdesign/core/theme";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ProjectsDialog } from "../../src/components/ProjectsDialog.tsx";
import type { ProjectsDialogHandle } from "../../src/components/ProjectsDialog.tsx";
import { defaultThemeSlug, themes } from "../../src/astryx-themes.ts";
import { LocaleProvider } from "../../src/shared/i18n.tsx";
import { fakeSession } from "./fake-projects.ts";

const data = { format: "python", version: 1, files: { "main.py": "a" } };

async function setup() {
  const fake = fakeSession();
  fake.api.projects.set(1, { id: 1, name: "Дом", data, revision: 1 });
  fake.api.projects.set(2, { id: 2, name: "Башня", data, revision: 1 });
  await fake.session.start();
  const ref = createRef<ProjectsDialogHandle>();
  render(
    <Theme theme={themes[defaultThemeSlug]}>
      <LocaleProvider initial="ru">
        <ProjectsDialog ref={ref} session={fake.session} />
      </LocaleProvider>
    </Theme>,
  );
  return { ...fake, ref };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ProjectsDialog", () => {
  it("the list shows the projects, the open one selected", async () => {
    const { ref, session } = await setup();
    await session.open(1);
    await act(async () => ref.current!.showList());
    expect(await screen.findByText("Башня")).toBeTruthy();
    const home = (await screen.findByText("Дом")).closest("[aria-current]");
    expect(home?.getAttribute("aria-current")).toBe("true");
  });

  it("an empty list says so", async () => {
    const { ref, api } = await setup();
    api.projects.clear();
    await act(async () => ref.current!.showList());
    expect(await screen.findByText("Пока нет сохранённых проектов.")).toBeTruthy();
  });

  it("saving new work asks for a name, then closes", async () => {
    const { ref, session } = await setup();
    await act(async () => ref.current!.askCreateName());
    fireEvent.change(await screen.findByLabelText("Название"), { target: { value: "Дом" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Сохранить" })));
    expect(ref.current!.isOpen()).toBe(false);
    expect(session.state().project?.name).toBe("Дом");
  });

  it("a taken name is explained in the form", async () => {
    const { ref, api } = await setup();
    api.create = vi.fn(async () => {
      throw Object.assign(new Error("x"), { status: 409, code: "name_taken" });
    });
    await act(async () => ref.current!.askCreateName());
    fireEvent.change(await screen.findByLabelText("Название"), { target: { value: "Дом" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Сохранить" })));
    expect(await screen.findByText("Проект с таким названием уже есть.")).toBeTruthy();
    expect(ref.current!.isOpen()).toBe(true);
  });

  it("deleting asks first", async () => {
    const { ref, api } = await setup();
    await act(async () => ref.current!.showList());
    await screen.findByText("Дом");
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    fireEvent.click(screen.getAllByRole("button", { name: "Удалить" })[0]!);
    expect(confirm).toHaveBeenCalledWith("Удалить проект «Дом»? Вернуть его не получится.");
    expect(api.calls.some(([kind]) => kind === "remove")).toBe(false);
  });

  it("a load error is announced as an alert", async () => {
    const { ref, api } = await setup();
    api.list = vi.fn(async () => {
      throw Object.assign(new Error("x"), { code: "network" });
    });
    await act(async () => ref.current!.showList());
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Нет связи с сервером.");
  });

  it("a failed load does not say there are no projects", async () => {
    const { ref, api } = await setup();
    api.list = vi.fn(async () => {
      throw new Error("boom");
    });
    await act(async () => ref.current!.showList());
    await screen.findByRole("alert");
    expect(screen.queryByText("Пока нет сохранённых проектов.")).toBeNull();
  });

  it("asking for a name focuses the field", async () => {
    const { ref } = await setup();
    await act(async () => ref.current!.askCreateName());
    const field = await screen.findByLabelText("Название");
    expect(document.activeElement).toBe(field);
  });

  it("renaming a project renames it in the list and keeps the dialog open", async () => {
    const { ref, api } = await setup();
    await act(async () => ref.current!.showList());
    await screen.findByText("Дом");
    fireEvent.click(screen.getAllByRole("button", { name: "Переименовать" })[0]!);
    const field = await screen.findByLabelText("Название");
    expect(field).toHaveValue("Дом");
    fireEvent.change(field, { target: { value: "Дворец" } });
    await act(async () =>
      fireEvent.click(within(field.closest("form")!).getByRole("button", { name: "Переименовать" })),
    );
    expect(await screen.findByText("Дворец")).toBeTruthy();
    expect(api.projects.get(1)!.name).toBe("Дворец");
    expect(ref.current!.isOpen()).toBe(true);
    expect(screen.queryByLabelText("Название")).toBeNull();
  });

  it("deleting after yes removes the project from the list", async () => {
    const { ref, api } = await setup();
    await act(async () => ref.current!.showList());
    await screen.findByText("Дом");
    vi.spyOn(window, "confirm").mockReturnValue(true);
    await act(async () => fireEvent.click(screen.getAllByRole("button", { name: "Удалить" })[0]!));
    await waitFor(() => expect(screen.queryByText("Дом")).toBeNull());
    expect(api.calls).toContainEqual(["remove", 1]);
    expect(screen.getByText("Башня")).toBeTruthy();
  });

  it("asking for a name again focuses the field and selects its text", async () => {
    const { ref } = await setup();
    await act(async () => ref.current!.showList());
    await screen.findByText("Дом");
    fireEvent.click(screen.getAllByRole("button", { name: "Переименовать" })[0]!);
    await screen.findByLabelText("Название");
    fireEvent.click(screen.getAllByRole("button", { name: "Переименовать" }).at(-1)!);
    const field = await screen.findByLabelText<HTMLInputElement>("Название");
    await waitFor(() => expect(field).toHaveValue("Башня"));
    expect(document.activeElement).toBe(field);
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, field.value.length]);
  });
});
