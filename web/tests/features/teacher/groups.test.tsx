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
import { conflict } from "./fake-schedule-server.ts";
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
  it("sees every group with its teacher and its students; a missing name is the nick", async () => {
    renderPanel("/teacher/groups", server());
    const python = await screen.findByRole("row", { name: /Python-1/ });
    expect(within(python).getByText("Борис Учителев")).toBeTruthy();
    expect(python.textContent).toContain("Аня Ученикова");
    expect(python.textContent).toContain("Боря Ученичков");
    const minecraft = screen.getByRole("row", { name: /Minecraft/ });
    expect(within(minecraft).getByText("ClaraMC")).toBeTruthy();
    expect(minecraft.textContent).toContain("Steve");
  });

  it("creates a group with a teacher and students", async () => {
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

  it("a taken name is shown at the name field and the form stays open", async () => {
    renderPanel("/teacher/groups", server());
    const dialog = await openDialog("Новая группа");
    fireEvent.change(within(dialog).getByLabelText("Название"), { target: { value: "Python-1" } });
    pickTeacher(dialog, "Борис Учителев");
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));

    const message = await within(dialog).findByText("Группа с таким названием уже есть.");
    expect(within(dialog).getByLabelText("Название")).toHaveAttribute("aria-invalid", "true");
    expect(dialog.contains(message)).toBe(true);
  });

  it("does not send a group without a name or a teacher", async () => {
    const api = server();
    renderPanel("/teacher/groups", api);
    const dialog = await openDialog("Новая группа");
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    expect(await within(dialog).findByText("Укажите название и учителя.")).toBeTruthy();
    expect(api.callsTo("POST", "/api/groups")).toHaveLength(0);
  });

  it("edits a group: the students who stay, a disabled one too, go back in member_ids", async () => {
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

  it("changes nothing, sends nothing when the form was not touched", async () => {
    const api = server();
    renderPanel("/teacher/groups", api);
    const dialog = await openDialog("Изменить группу «Python-1»");
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(api.callsTo("PATCH", "/api/groups/7")).toHaveLength(0);
  });

  it("a disabled person is marked as such and cannot be newly added", async () => {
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

  it("finds one student among a hundred by search and picks by click", async () => {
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

  it("picks a student with the keyboard alone", async () => {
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

  it("deletes a group only after a confirmation", async () => {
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

  it("says why a group with lessons stays", async () => {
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

  it("shows names as plain text, never as markup", async () => {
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
  it("sees own groups with the students, without edit buttons and without the people list", async () => {
    const api = server(PEOPLE, [[7, "Python-1", 2, [10, 11]]]);
    renderPanel("/teacher/groups", api, { role: "teacher" });
    const row = await screen.findByRole("row", { name: /Python-1/ });
    expect(row.textContent).toContain("Аня Ученикова");
    expect(screen.queryByRole("button", { name: "Новая группа" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Изменить группу/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Удалить группу/ })).toBeNull();
    expect(api.callsTo("GET", "/api/people")).toHaveLength(0);
  });

  it("says there are no groups yet", async () => {
    renderPanel("/teacher/groups", server(PEOPLE, []), { role: "teacher" });
    expect(await screen.findByText("Вам пока не назначили ни одной группы.")).toBeTruthy();
  });
});

describe("groups, states of the screen", () => {
  it("an admin with no groups gets an empty state and the way to make one", async () => {
    renderPanel("/teacher/groups", server(PEOPLE, []));
    expect(await screen.findByText("Групп пока нет.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Новая группа" })).toBeTruthy();
  });

  it("shows a loading state until the list comes", async () => {
    const api = server();
    const release = api.hold();
    renderPanel("/teacher/groups", api);
    expect(await screen.findByText("Загрузка…")).toBeTruthy();
    release();
    expect(await screen.findByRole("row", { name: /Python-1/ })).toBeTruthy();
    // The announcement of the spinner may stay in its live region for a moment
    await waitFor(() => expect(screen.queryByText("Загрузка…")).toBeNull());
  });

  it("a failed request says so and 'try again' loads it", async () => {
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

describe("groups, a schedule conflict", () => {
  /** What the alerts of the dialog say; Astryx adds a live region that fills in a moment later. */
  async function alertText(dialog: HTMLElement): Promise<string> {
    let said = "";
    await waitFor(() => {
      said = within(dialog)
        .getAllByRole("alert")
        .map((alert) => alert.textContent ?? "")
        .join(" ")
        .trim();
      expect(said).not.toBe("");
    });
    return said;
  }

  it("adding a busy student says who is busy and when, not «HTTP 409»", async () => {
    const api = server();
    renderPanel("/teacher/groups", api);
    const dialog = await openDialog("Изменить группу «Python-1»");
    api.failNextGroupWrite(409, "schedule_conflict", {
      conflicts: [conflict("student", 12, PEOPLE, new Date(2026, 5, 10, 13, 0))],
    });
    searchStudents(dialog, "Steve");
    fireEvent.click(screen.getByRole("option", { name: /Steve/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    const said = await alertText(dialog);
    expect(said).toMatch(/Ученик Steve.*10 июня.*13:00.*14:00/);
    expect(said).not.toMatch(/HTTP|Ошибка сервера/);
  });

  it("changing the teacher to a busy one says who is busy and when", async () => {
    const api = server();
    renderPanel("/teacher/groups", api);
    const dialog = await openDialog("Изменить группу «Python-1»");
    api.failNextGroupWrite(409, "schedule_conflict", {
      conflicts: [conflict("teacher", 3, PEOPLE, new Date(2026, 5, 11, 9, 30), 90)],
    });
    pickTeacher(dialog, "ClaraMC");
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    const said = await alertText(dialog);
    expect(said).toMatch(/Учитель ClaraMC.*11 июня.*0?9:30.*11:00/);
    expect(said).not.toMatch(/HTTP|Ошибка сервера/);
    // The dialog stays open, so the admin can pick someone else
    expect(screen.getByRole("dialog")).toBe(dialog);
  });
});

// The kind of a group (group B): it says which balance the lessons are charged to.

function pickKind(dialog: HTMLElement, option: string, label = /^Вид уроков/): void {
  fireEvent.click(within(dialog).getByRole("button", { name: label }));
  fireEvent.click(screen.getByRole("option", { name: option }));
}

const kindServer = (kind: "group" | "individual" = "group") =>
  fakePanelServer({ people: PEOPLE, groups: [[9, "Solo", 2, [10]]], kinds: { 9: kind } });

const kindField = (dialog: HTMLElement): HTMLElement =>
  within(dialog).getByRole("button", { name: /^Вид уроков/ });

const save = (dialog: HTMLElement, label = "Сохранить"): void => {
  fireEvent.click(within(dialog).getByRole("button", { name: label }));
};

/** Creates a group as the admin; `kind` is left as the form offers it when null. */
async function createGroup(kind: string | null): Promise<ReturnType<typeof server>> {
  const api = server();
  renderPanel("/teacher/groups", api);
  const dialog = await openDialog("Новая группа");
  expect(kindField(dialog).textContent).toContain("Групповые");
  fireEvent.change(within(dialog).getByLabelText("Название"), { target: { value: "Новая" } });
  pickTeacher(dialog, "Борис Учителев");
  if (kind !== null) {
    pickKind(dialog, kind);
  }
  save(dialog);
  await waitFor(() => expect(api.callsTo("POST", "/api/groups")).toHaveLength(1));
  return api;
}

describe("the kind of a group", () => {
  it.fails("a new group is a group one unless the admin picks otherwise, and the kind is sent", async () => {
    const api = await createGroup(null);
    expect(api.callsTo("POST", "/api/groups")[0]?.body).toMatchObject({ kind: "group" });
  });

  it.fails("the admin creates an individual group", async () => {
    const api = await createGroup("Индивидуальные");
    expect(api.callsTo("POST", "/api/groups")[0]?.body).toMatchObject({ kind: "individual" });
  });

  it.fails("the admin changes the kind of a group and only the kind is sent", async () => {
    const api = kindServer();
    renderPanel("/teacher/groups", api);
    const dialog = await openDialog("Изменить группу «Solo»");
    expect(kindField(dialog).textContent).toContain("Групповые");
    pickKind(dialog, "Индивидуальные");
    save(dialog);
    await waitFor(() => expect(api.callsTo("PATCH", "/api/groups/9")).toHaveLength(1));
    expect(api.callsTo("PATCH", "/api/groups/9")[0]?.body).toEqual({ kind: "individual" });
  });

  it.fails("shows the kind of the group, and renaming does not send it", async () => {
    const api = kindServer("individual");
    renderPanel("/teacher/groups", api);
    const dialog = await openDialog("Изменить группу «Solo»");
    expect(kindField(dialog).textContent).toContain("Индивидуальные");
    fireEvent.change(within(dialog).getByLabelText("Название"), { target: { value: "Solo-2" } });
    save(dialog);
    await waitFor(() => expect(api.callsTo("PATCH", "/api/groups/9")).toHaveLength(1));
    expect(api.callsTo("PATCH", "/api/groups/9")[0]?.body).toEqual({ name: "Solo-2" });
  });

  it.fails("says that an individual group takes one student and keeps the form", async () => {
    renderPanel("/teacher/groups", server());
    const dialog = await openDialog("Изменить группу «Python-1»");
    pickKind(dialog, "Индивидуальные");
    save(dialog);
    expect(
      await within(dialog).findByText("В индивидуальной группе может быть только один ученик."),
    ).toBeTruthy();
    expect(screen.getByRole("dialog")).toBe(dialog);
  });

  it.fails("says the same in Portuguese", async () => {
    renderPanel("/teacher/groups", server(), { locale: "pt-br" });
    const dialog = await openDialog("Editar o grupo «Python-1»");
    pickKind(dialog, "Individuais", /^Tipo de aula/);
    save(dialog, "Salvar");
    expect(await within(dialog).findByText("Um grupo individual pode ter só um aluno.")).toBeTruthy();
  });
});
