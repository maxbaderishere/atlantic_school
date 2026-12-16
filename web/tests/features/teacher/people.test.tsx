import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ADMIN, ANYA, BORIS, CLARA, NAMELESS, SLEEPY, fakePanelServer, person } from "./fake-panel-server.ts";
import type { Person } from "./fake-panel-server.ts";
import { renderPanel } from "./render-panel.tsx";

const VERA = person(14, { name: "Вера Свободная", username: "vera", mc_nick: "VeraMC" });
const PEOPLE = [ADMIN, BORIS, CLARA, ANYA, NAMELESS, SLEEPY, VERA];
// Clara teaches Minecraft and has 2 planned lessons; Anya is in Minecraft; Boris and Vera hold nothing
const GROUPS: [number, string, number, number[]][] = [[8, "Minecraft", 3, [10, 12]]];

const server = (people: Person[] = PEOPLE) => fakePanelServer({ people, groups: GROUPS, lessons: { 3: 2 } });

/** The error banner; Astryx has an empty live region with the same role, hence the text to look for. */
const alertWith = async (match: RegExp): Promise<HTMLElement> => {
  const found = await screen.findByText(match);
  return found.closest<HTMLElement>("[role=alert]")!;
};

const row = (login: RegExp): Promise<HTMLElement> => screen.findByRole("row", { name: login });

describe("people", () => {
  it("lists name, login, nick and role; the nick stands in for a missing name", async () => {
    renderPanel("/teacher/people", server());
    const boris = await row(/\bboris\b/);
    expect(within(boris).getByText("Борис Учителев")).toBeTruthy();
    expect(within(boris).getByText("BorisMC")).toBeTruthy();
    expect(within(boris).getByText("Учитель")).toBeTruthy();
    expect(within(await row(/\bvera\b/)).getByText("Ученик")).toBeTruthy();
    // Name and nick columns both show it
    expect(within(await row(/\bclara\b/)).getAllByText("ClaraMC")).toHaveLength(2);
  });

  it("marks a disabled person", async () => {
    renderPanel("/teacher/people", server());
    expect(within(await row(/\bsonya\b/)).getByText("Отключён")).toBeTruthy();
    expect(within(await row(/\bvera\b/)).queryByText("Отключён")).toBeNull();
  });

  it("an admin's row has no role switch", async () => {
    renderPanel("/teacher/people", server());
    const ada = await row(/\bada\b/);
    expect(within(ada).getByText("Администратор")).toBeTruthy();
    expect(within(ada).queryByRole("switch")).toBeNull();
    expect(within(await row(/\bvera\b/)).getByRole("switch")).toBeTruthy();
  });

  it("sets a name", async () => {
    const api = server();
    renderPanel("/teacher/people", api);
    fireEvent.click(await screen.findByRole("button", { name: "Изменить имя: Аня Ученикова" }));
    const dialog = await screen.findByRole("dialog");
    const input = within(dialog).getByLabelText("Имя");
    expect(input).toHaveValue("Аня Ученикова");
    fireEvent.change(input, { target: { value: "Анна Новая" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));

    await waitFor(() => expect(api.callsTo("PATCH", "/api/people/10")).toHaveLength(1));
    expect(api.callsTo("PATCH", "/api/people/10")[0]?.body).toEqual({ name: "Анна Новая" });
    expect(within(await row(/\banya\b/)).getByText("Анна Новая")).toBeTruthy();
  });

  it("clears a name: an empty field sends null and the nick comes back", async () => {
    const api = server();
    renderPanel("/teacher/people", api);
    fireEvent.click(await screen.findByRole("button", { name: "Изменить имя: Борис Учителев" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Имя"), { target: { value: "   " } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));

    await waitFor(() => expect(api.callsTo("PATCH", "/api/people/2")).toHaveLength(1));
    expect(api.callsTo("PATCH", "/api/people/2")[0]?.body).toEqual({ name: null });
    expect(within(await row(/\bboris\b/)).getAllByText("BorisMC")).toHaveLength(2);
  });

  it("makes a teacher and unmakes one", async () => {
    const api = server();
    renderPanel("/teacher/people", api);
    const vera = await row(/\bvera\b/);
    const toggle = within(vera).getByRole("switch", { name: "Учитель: Вера Свободная" });
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);
    await waitFor(() => expect(api.callsTo("PATCH", "/api/people/14")).toHaveLength(1));
    expect(api.callsTo("PATCH", "/api/people/14")[0]?.body).toEqual({ role: "teacher" });
    await waitFor(() => expect(within(vera).getByText("Учитель")).toBeTruthy());
    expect(within(vera).getByRole("switch")).toBeChecked();

    const boris = await row(/\bboris\b/);
    fireEvent.click(within(boris).getByRole("switch", { name: "Учитель: Борис Учителев" }));
    await waitFor(() => expect(within(boris).getByText("Ученик")).toBeTruthy());
    expect(api.callsTo("PATCH", "/api/people/2")[0]?.body).toEqual({ role: "student" });
  });

  it("role_in_use names the groups and the number of lessons, and the role stays", async () => {
    renderPanel("/teacher/people", server());
    const clara = await row(/\bclara\b/);
    fireEvent.click(within(clara).getByRole("switch", { name: "Учитель: ClaraMC" }));
    const alert = await alertWith(/Нельзя/);
    expect(alert.textContent).toContain("Нельзя снять роль учителя");
    expect(alert.textContent).toContain("Группы: Minecraft.");
    expect(alert.textContent).toContain("Запланированных уроков: 2.");
    expect(within(clara).getByRole("switch")).toBeChecked();
    expect(within(clara).getByText("Учитель")).toBeTruthy();
  });

  it("a student in groups cannot become a teacher: the groups are named", async () => {
    renderPanel("/teacher/people", server());
    fireEvent.click(within(await row(/\banya\b/)).getByRole("switch", { name: "Учитель: Аня Ученикова" }));
    const alert = await alertWith(/Нельзя/);
    expect(alert.textContent).toContain("учителем");
    expect(alert.textContent).toContain("Группы: Minecraft.");
    expect(alert.textContent).not.toContain("уроков");
  });

  it("a failed change says so in words, not in the server's English", async () => {
    const api = server();
    renderPanel("/teacher/people", api);
    const vera = await row(/\bvera\b/);
    api.failWith = 500;
    fireEvent.click(within(vera).getByRole("switch", { name: "Учитель: Вера Свободная" }));
    expect(await screen.findByText("Ошибка сервера (HTTP 500).")).toBeTruthy();
    expect(screen.queryByText(/Something went wrong/)).toBeNull();
    expect(within(vera).getByRole("switch")).not.toBeChecked();
  });

  it("finds people by name, login or nick", async () => {
    renderPanel("/teacher/people", server());
    await row(/\bvera\b/);
    fireEvent.change(screen.getByPlaceholderText("Поиск по имени, логину и нику"), {
      target: { value: "CLARA" },
    });
    expect(screen.queryByRole("row", { name: /\bvera\b/ })).toBeNull();
    expect(screen.getByRole("row", { name: /\bclara\b/ })).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("Поиск по имени, логину и нику"), {
      target: { value: "нет такого" },
    });
    expect(await screen.findByText("Никого не найдено.")).toBeTruthy();
  });

  it("shows names as plain text, never as markup", async () => {
    const evil: Person = { ...VERA, name: '<img src=x onerror="alert(1)">' };
    renderPanel("/teacher/people", server([ADMIN, evil]));
    const vera = await row(/\bvera\b/);
    expect(vera.textContent).toContain('<img src=x onerror="alert(1)">');
    expect(document.querySelector("img[src='x']")).toBeNull();
  });

  it("shows a loading state, then the table", async () => {
    const api = server();
    const release = api.hold();
    renderPanel("/teacher/people", api);
    expect(await screen.findByText("Загрузка…")).toBeTruthy();
    release();
    expect(await row(/\bvera\b/)).toBeTruthy();
  });

  it("a failed request says so and 'try again' loads it", async () => {
    const api = server();
    api.failWith = 503;
    renderPanel("/teacher/people", api);
    expect(await screen.findByText("Не удалось загрузить список.")).toBeTruthy();
    api.failWith = null;
    fireEvent.click(screen.getByRole("button", { name: "Попробовать ещё раз" }));
    expect(await row(/\bvera\b/)).toBeTruthy();
  });
});
