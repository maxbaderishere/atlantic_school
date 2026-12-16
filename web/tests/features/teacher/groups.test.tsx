import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  ADMIN,
  ANYA,
  BORIS,
  BORYA,
  CLARA,
  NAMELESS,
  SLEEPY,
  fakePanelServer,
  manyStudents,
} from "./fake-panel-server.ts";
import type { Person } from "./fake-panel-server.ts";
import { renderPanel } from "./render-panel.tsx";

const PEOPLE = [ADMIN, BORIS, CLARA, ANYA, BORYA, NAMELESS, SLEEPY];
const GROUPS: [number, string, number, number[]][] = [
  [7, "Python-1", 2, [10, 11]],
  [8, "Minecraft", 3, [12, 13]],
];

const server = (people: Person[] = PEOPLE, groups = GROUPS) => fakePanelServer({ people, groups });

async function openDialog(name: RegExp | string): Promise<HTMLElement> {
  fireEvent.click(await screen.findByRole("button", { name }));
  return screen.findByRole("dialog");
}

function pickTeacher(dialog: HTMLElement, name: string): void {
  fireEvent.click(within(dialog).getByRole("button", { name: /^Учитель/ }));
  fireEvent.click(screen.getByRole("option", { name }));
}

function searchStudents(dialog: HTMLElement, query: string): HTMLElement {
  fireEvent.click(within(dialog).getByRole("button", { name: /Ученики/ }));
  const search = screen.getByPlaceholderText("Найти ученика…");
  fireEvent.change(search, { target: { value: query } });
  return search;
}

describe("groups, the admin", () => {
  it.fails("sees every group with its teacher and its students; a missing name is the nick", async () => {
    renderPanel("/teacher/groups", server());
    const python = await screen.findByRole("row", { name: /Python-1/ });
    expect(within(python).getByText("Борис Учителев")).toBeTruthy();
    expect(python.textContent).toContain("Аня Ученикова");
    expect(python.textContent).toContain("Боря Ученичков");
    const minecraft = screen.getByRole("row", { name: /Minecraft/ });
    expect(within(minecraft).getByText("ClaraMC")).toBeTruthy();
    expect(minecraft.textContent).toContain("Steve");
  });

  it.fails("creates a group with a teacher and students", async () => {
    const api = server();
    renderPanel("/teacher/groups", api);
    const dialog = await openDialog("Новая группа");
    fireEvent.change(within(dialog).getByLabelText("Название"), { target: { value: "  Python-2 " } });
    pickTeacher(dialog, "Борис Учителев");
    searchStudents(dialog, "Аня");
    fireEvent.click(screen.getByRole("option", { name: /Аня Ученикова/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));

    expect(await screen.findByRole("row", { name: /Python-2/ })).toBeTruthy();
    const [post] = api.callsTo("POST", "/api/groups");
    expect(post?.body).toEqual({ name: "Python-2", teacher_id: 2, member_ids: [10] });
  });

  it.fails("a taken name is shown at the name field and the form stays open", async () => {
    renderPanel("/teacher/groups", server());
    const dialog = await openDialog("Новая группа");
    fireEvent.change(within(dialog).getByLabelText("Название"), { target: { value: "Python-1" } });
    pickTeacher(dialog, "Борис Учителев");
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));

    const message = await within(dialog).findByText("Группа с таким названием уже есть.");
    expect(within(dialog).getByLabelText("Название")).toHaveAttribute("aria-invalid", "true");
    expect(dialog.contains(message)).toBe(true);
  });

  it.fails("does not send a group without a name or a teacher", async () => {
    const api = server();
    renderPanel("/teacher/groups", api);
    const dialog = await openDialog("Новая группа");
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    expect(await within(dialog).findByText("Укажите название и учителя.")).toBeTruthy();
    expect(api.callsTo("POST", "/api/groups")).toHaveLength(0);
  });

  it.fails("edits a group: the students who stay, a disabled one too, go back in member_ids", async () => {
    const api = server();
    renderPanel("/teacher/groups", api);
    const dialog = await openDialog("Изменить группу «Minecraft»");
    // Minecraft holds Steve (12) and the disabled Sonya (13): Steve leaves, Sonya stays
    fireEvent.change(within(dialog).getByLabelText("Название"), { target: { value: "Minecraft-2" } });
    searchStudents(dialog, "Steve");
    fireEvent.click(screen.getByRole("option", { name: /Steve/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));

    await waitFor(() => expect(api.callsTo("PATCH", "/api/groups/8")).toHaveLength(1));
    expect(api.callsTo("PATCH", "/api/groups/8")[0]?.body).toEqual({ name: "Minecraft-2", member_ids: [13] });
    expect(await screen.findByRole("row", { name: /Minecraft-2/ })).toBeTruthy();
  });

  it.fails("changes nothing, sends nothing when the form was not touched", async () => {
    const api = server();
    renderPanel("/teacher/groups", api);
    const dialog = await openDialog("Изменить группу «Python-1»");
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(api.callsTo("PATCH", "/api/groups/7")).toHaveLength(0);
  });

  it.fails("a disabled person is marked as such and cannot be newly added", async () => {
    const api = server();
    renderPanel("/teacher/groups", api);
    const dialog = await openDialog("Изменить группу «Python-1»");
    searchStudents(dialog, "Соня");
    const option = screen.getByRole("option", { name: /Соня Отключённая/ });
    expect(option.textContent).toContain("отключён");
    expect(option).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(option);
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(api.callsTo("PATCH", "/api/groups/7")).toHaveLength(0);
  });

  it.fails("finds one student among a hundred by search and picks by click", async () => {
    const api = server([...PEOPLE, ...manyStudents(100)]);
    renderPanel("/teacher/groups", api);
    const dialog = await openDialog("Новая группа");
    fireEvent.change(within(dialog).getByLabelText("Название"), { target: { value: "Большая" } });
    pickTeacher(dialog, "Борис Учителев");
    searchStudents(dialog, "Студент 77");
    expect(screen.getAllByRole("option")).toHaveLength(1);
    fireEvent.click(screen.getByRole("option", { name: "Студент 77" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    await waitFor(() => expect(api.callsTo("POST", "/api/groups")).toHaveLength(1));
    expect(api.callsTo("POST", "/api/groups")[0]?.body).toMatchObject({ member_ids: [1076] });
  });

  it.fails("picks a student with the keyboard alone", async () => {
    const api = server([...PEOPLE, ...manyStudents(100)]);
    renderPanel("/teacher/groups", api);
    const dialog = await openDialog("Новая группа");
    fireEvent.change(within(dialog).getByLabelText("Название"), { target: { value: "Клавиатура" } });
    pickTeacher(dialog, "Борис Учителев");
    const search = searchStudents(dialog, "Студент 42");
    fireEvent.keyDown(search, { key: "ArrowDown" });
    fireEvent.keyDown(search, { key: "Enter" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    await waitFor(() => expect(api.callsTo("POST", "/api/groups")).toHaveLength(1));
    expect(api.callsTo("POST", "/api/groups")[0]?.body).toMatchObject({ member_ids: [1041] });
  });

  it.fails("deletes a group only after a confirmation", async () => {
    const api = server();
    renderPanel("/teacher/groups", api);
    fireEvent.click(await screen.findByRole("button", { name: "Удалить группу «Python-1»" }));
    const confirm = await screen.findByRole("alertdialog");
    expect(confirm.textContent).toContain("Python-1");
    expect(api.callsTo("DELETE", "/api/groups/7")).toHaveLength(0);

    fireEvent.click(within(confirm).getByRole("button", { name: "Отмена" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(api.callsTo("DELETE", "/api/groups/7")).toHaveLength(0);
    expect(screen.getByRole("row", { name: /Python-1/ })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Удалить группу «Python-1»" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Удалить" }));
    await waitFor(() => expect(screen.queryByRole("row", { name: /Python-1/ })).toBeNull());
    expect(api.callsTo("DELETE", "/api/groups/7")).toHaveLength(1);
  });

  it.fails("says why a group with lessons stays", async () => {
    const api = server();
    // The server of this test answers 409 group_has_lessons to the delete
    const handle = api.handle.bind(api);
    api.handle = async (input, init) =>
      init.method === "DELETE"
        ? new Response(JSON.stringify({ ok: false, error: "x", data: { code: "group_has_lessons" } }), {
            status: 409,
            headers: { "Content-Type": "application/json" },
          })
        : handle(input, init);
    renderPanel("/teacher/groups", api);
    fireEvent.click(await screen.findByRole("button", { name: "Удалить группу «Python-1»" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Удалить" }));
    expect(await screen.findByText("В группе есть уроки: её нельзя удалить.")).toBeTruthy();
    expect(screen.getByRole("row", { name: /Python-1/ })).toBeTruthy();
  });

  it.fails("shows names as plain text, never as markup", async () => {
    const evil: Person = { ...ANYA, id: 50, name: '<img src=x onerror="alert(1)"><b>bold</b>' };
    renderPanel("/teacher/groups", server([...PEOPLE, evil], [[7, "<i>Python</i>", 2, [50]]]));
    expect(await screen.findByText("<i>Python</i>")).toBeTruthy();
    const row = screen.getByRole("row", { name: /Python/ });
    expect(row.textContent).toContain('<img src=x onerror="alert(1)"><b>bold</b>');
    expect(document.querySelector("img[src='x']")).toBeNull();
    expect(row.querySelector("b, i")).toBeNull();
  });
});

describe("groups, the teacher", () => {
  it.fails(
    "sees own groups with the students, without edit buttons and without the people list",
    async () => {
      const api = server(PEOPLE, [[7, "Python-1", 2, [10, 11]]]);
      renderPanel("/teacher/groups", api, { role: "teacher" });
      const row = await screen.findByRole("row", { name: /Python-1/ });
      expect(row.textContent).toContain("Аня Ученикова");
      expect(screen.queryByRole("button", { name: "Новая группа" })).toBeNull();
      expect(screen.queryByRole("button", { name: /Изменить группу/ })).toBeNull();
      expect(screen.queryByRole("button", { name: /Удалить группу/ })).toBeNull();
      expect(api.callsTo("GET", "/api/people")).toHaveLength(0);
    },
  );

  it.fails("says there are no groups yet", async () => {
    renderPanel("/teacher/groups", server(PEOPLE, []), { role: "teacher" });
    expect(await screen.findByText("Вам пока не назначили ни одной группы.")).toBeTruthy();
  });
});

describe("groups, states of the screen", () => {
  it.fails("an admin with no groups gets an empty state and the way to make one", async () => {
    renderPanel("/teacher/groups", server(PEOPLE, []));
    expect(await screen.findByText("Групп пока нет.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Новая группа" })).toBeTruthy();
  });

  it.fails("shows a loading state until the list comes", async () => {
    const api = server();
    const release = api.hold();
    renderPanel("/teacher/groups", api);
    expect(await screen.findByText("Загрузка…")).toBeTruthy();
    release();
    expect(await screen.findByRole("row", { name: /Python-1/ })).toBeTruthy();
    expect(screen.queryByText("Загрузка…")).toBeNull();
  });

  it.fails("a failed request says so and 'try again' loads it", async () => {
    const api = server();
    api.failWith = 500;
    renderPanel("/teacher/groups", api);
    expect(await screen.findByText("Не удалось загрузить список.")).toBeTruthy();
    expect(screen.queryByText(/Something went wrong/)).toBeNull();
    api.failWith = null;
    fireEvent.click(screen.getByRole("button", { name: "Попробовать ещё раз" }));
    expect(await screen.findByRole("row", { name: /Python-1/ })).toBeTruthy();
  });
});
