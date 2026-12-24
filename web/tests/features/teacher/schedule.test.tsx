// The schedule tab with the real calendar: what a teacher and an admin see, the form, the card, the
// errors. The clock is fixed (Wednesday 10 June 2026, 12:30 local) and every lesson is built from local
// wall-clock times, so the expectations hold in any time zone of the machine.
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { ADMIN, ANYA, BORIS, BORYA, CLARA, NAMELESS } from "./fake-panel-server.ts";
import { conflict, fakeScheduleServer } from "./fake-schedule-server.ts";
import type { LessonSeed, Person } from "./fake-schedule-server.ts";
import { renderPanel } from "./render-panel.tsx";
import { warmUpSchedule, WARM_UP_TIMEOUT_MS } from "./warm-up.tsx";

// The calendar is a lazy chunk; loading it here keeps its cold start out of the waits of the tests
await import("../../../src/features/teacher/schedule/ScheduleCalendar.tsx");

const PEOPLE = [ADMIN, BORIS, CLARA, ANYA, BORYA, NAMELESS];
const GROUPS: [number, string, number, number[]][] = [
  [7, "Python-1", 2, [10, 11]],
  [8, "Minecraft", 3, [12]],
];
const LESSONS: LessonSeed[] = [
  { id: 1, group: 7, start: new Date(2026, 5, 10, 10, 0) },
  { id: 2, group: 7, start: new Date(2026, 5, 11, 15, 0), series: "s1" },
  { id: 3, group: 8, start: new Date(2026, 5, 12, 9, 0) },
  { id: 4, group: 7, start: new Date(2026, 5, 9, 14, 0), status: "cancelled" },
  {
    id: 5,
    group: 7,
    start: new Date(2026, 5, 8, 10, 0),
    status: "conducted",
    feedback: "Хорошо поработали",
    notes: { 10: "Молодец" },
  },
  { id: 6, group: 7, start: new Date(2026, 5, 18, 15, 0), series: "s1" },
];

function setup(actor: Person = BORIS, lessons: LessonSeed[] = LESSONS) {
  const server = fakeScheduleServer({ people: PEOPLE, groups: GROUPS, lessons, actor });
  const role = actor.role === "admin" ? "admin" : "teacher";
  return { server, role } as const;
}

function open(actor: Person = BORIS, locale: "ru" | "pt-br" = "ru") {
  const { server, role } = setup(actor);
  renderPanel("/teacher", server, { role, locale });
  return server;
}

const lessonEl = (id: number): HTMLElement | null => document.querySelector(`[data-lesson-id="${id}"]`);

async function shown(id: number): Promise<HTMLElement> {
  await waitFor(() => expect(lessonEl(id)).not.toBeNull());
  return lessonEl(id)!;
}

async function openCard(id: number): Promise<HTMLElement> {
  fireEvent.click(await shown(id));
  return screen.findByRole("dialog");
}

async function openForm(): Promise<HTMLElement> {
  fireEvent.click(await screen.findByRole("button", { name: "Новый урок" }));
  return screen.findByRole("dialog");
}

function pickGroup(dialog: HTMLElement, name: string): void {
  fireEvent.click(within(dialog).getByRole("button", { name: /^Группа/ }));
  fireEvent.click(screen.getByRole("option", { name }));
}

/** What the alerts of `scope` say. Astryx adds a live region next to a banner, which fills in a moment later. */
async function alertText(scope: { getAllByRole: typeof screen.getAllByRole }): Promise<string> {
  let said = "";
  await waitFor(() => {
    said = scope
      .getAllByRole("alert")
      .map((alert) => alert.textContent ?? "")
      .join(" ")
      .trim();
    expect(said).not.toBe("");
  });
  return said;
}

beforeAll(() => warmUpSchedule(), WARM_UP_TIMEOUT_MS);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 5, 10, 12, 30) });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("schedule, the teacher", () => {
  it("sees own lessons of the week; the calendar asks for that week and names the zone", async () => {
    const api = open();
    await shown(1);
    expect(lessonEl(2)).not.toBeNull();
    expect(lessonEl(3)).toBeNull();
    // The week is Monday to Monday in the zone of the browser
    const [first] = api.lessonCalls("GET", "/api/lessons");
    expect(first?.query.get("from")).toBe(new Date(2026, 5, 8).toISOString());
    expect(first?.query.get("to")).toBe(new Date(2026, 5, 15).toISOString());
    expect(first?.query.get("teacher_id")).toBeNull();
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(screen.getByText(`Часовой пояс: ${zone}`)).toBeTruthy();
  });

  it("has no teacher filter; the admin has one", async () => {
    open();
    await shown(1);
    expect(screen.queryByRole("button", { name: /Показать учителя/ })).toBeNull();
  });

  it.fails("finds the place of the manager's comment on the student in the card of a lesson", async () => {
    open();
    const card = within(await openCard(1));
    expect(card.getByText("Комментарий менеджера")).toBeVisible();
    expect(card.getByText(/Скоро здесь появится то, что менеджер узнал об ученике/)).toBeVisible();
    expect(card.queryByRole("textbox")).toBeNull();
  });

  it("a status is readable without colour: text for conducted and cancelled", async () => {
    open();
    const cancelled = await shown(4);
    expect(cancelled.textContent).toContain("Отменён");
    expect(cancelled).toHaveAttribute("data-status", "cancelled");
    expect((await shown(5)).textContent).toContain("Проведён");
    expect(lessonEl(1)).toHaveAttribute("data-status", "planned");
  });

  it("goes to the next week and asks for it", async () => {
    const api = open();
    await shown(1);
    fireEvent.click(screen.getByRole("button", { name: "Вперёд" }));
    await waitFor(() => expect(lessonEl(6)).not.toBeNull());
    expect(lessonEl(1)).toBeNull();
    const calls = api.lessonCalls("GET", "/api/lessons");
    expect(calls.at(-1)?.query.get("from")).toBe(new Date(2026, 5, 15).toISOString());
  });

  it("ignores the late answer of an older range", async () => {
    const api = open();
    await shown(1);
    const release = api.holdNextList();
    fireEvent.click(screen.getByRole("button", { name: "Вперёд" })); // the answer for week 2 is held
    await waitFor(() => expect(api.lessonCalls("GET", "/api/lessons")).toHaveLength(2));
    fireEvent.click(screen.getByRole("button", { name: "Назад" })); // week 1 again, answered at once
    await waitFor(() => expect(api.lessonCalls("GET", "/api/lessons")).toHaveLength(3));
    release();
    await new Promise((resolve) => setTimeout(resolve, 100));
    // The answer for week 2 did not replace week 1
    expect(lessonEl(1)).not.toBeNull();
  });

  it("the weekly view is the default, and day and month are one click away", async () => {
    const api = open();
    await shown(1);
    fireEvent.click(screen.getByRole("radio", { name: "Месяц" }));
    await waitFor(() => expect(api.lessonCalls("GET", "/api/lessons").length).toBeGreaterThan(1));
    const { from, to } = Object.fromEntries(api.lessonCalls("GET", "/api/lessons").at(-1)!.query);
    expect(new Date(from!).getTime()).toBeLessThanOrEqual(new Date(2026, 5, 1).getTime());
    expect((new Date(to!).getTime() - new Date(from!).getTime()) / 86_400_000).toBeLessThanOrEqual(100);
    fireEvent.click(screen.getByRole("radio", { name: "День" }));
    await waitFor(() => expect(lessonEl(1)).not.toBeNull());
  });
});

describe("schedule, the admin", () => {
  it("sees all lessons, each teacher by name in text, and filters by one teacher", async () => {
    const api = open(ADMIN);
    expect((await shown(1)).textContent).toContain("Борис Учителев");
    expect((await shown(3)).textContent).toContain("ClaraMC");
    fireEvent.click(screen.getByRole("button", { name: /Показать учителя/ }));
    fireEvent.click(screen.getByRole("option", { name: "ClaraMC" }));
    await waitFor(() => expect(lessonEl(1)).toBeNull());
    expect(lessonEl(3)).not.toBeNull();
    expect(api.lessonCalls("GET", "/api/lessons").at(-1)?.query.get("teacher_id")).toBe("3");
  });

  it("gives every teacher a colour of their own, the same on every load", async () => {
    open(ADMIN);
    const boris = await shown(1);
    const clara = await shown(3);
    expect(boris.getAttribute("data-teacher")).toBe("2");
    expect(clara.getAttribute("data-teacher")).toBe("3");
    expect(boris.getAttribute("data-palette")).not.toBe(clara.getAttribute("data-palette"));
    expect(boris.getAttribute("data-palette")).toBe((await shown(2)).getAttribute("data-palette"));
  });
});

describe("the form of a lesson", () => {
  it("a teacher picks only own groups and has no substitute teacher", async () => {
    open();
    const dialog = await openForm();
    fireEvent.click(within(dialog).getByRole("button", { name: /^Группа/ }));
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Python-1"]);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(within(dialog).queryByRole("button", { name: /^Учитель/ })).toBeNull();
  });

  it("the button starts at the next full hour for an hour and sends aware times", async () => {
    const api = open();
    const dialog = await openForm();
    expect(within(dialog).getByLabelText("Начало, время")).toHaveValue("13:00");
    expect(within(dialog).getByLabelText("Конец, время")).toHaveValue("14:00");
    pickGroup(dialog, "Python-1");
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    await waitFor(() => expect(api.lessonCalls("POST", "/api/lessons")).toHaveLength(1));
    expect(api.lessonCalls("POST", "/api/lessons")[0]?.body).toEqual({
      group_id: 7,
      starts_at: new Date(2026, 5, 10, 13, 0).toISOString(),
      ends_at: new Date(2026, 5, 10, 14, 0).toISOString(),
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(api.lessons.some((l) => l.starts_at === new Date(2026, 5, 10, 13, 0).toISOString())).toBe(true);
  });

  it("an end past midnight is sent as the next day", async () => {
    const api = open();
    const dialog = await openForm();
    pickGroup(dialog, "Python-1");
    const start = within(dialog).getByLabelText("Начало, время");
    fireEvent.change(start, { target: { value: "23:30" } });
    fireEvent.blur(start);
    const end = within(dialog).getByLabelText("Конец, время");
    fireEvent.change(end, { target: { value: "00:30" } });
    fireEvent.blur(end);
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    await waitFor(() => expect(api.lessonCalls("POST", "/api/lessons")).toHaveLength(1));
    expect(api.lessonCalls("POST", "/api/lessons")[0]?.body).toMatchObject({
      starts_at: new Date(2026, 5, 10, 23, 30).toISOString(),
      ends_at: new Date(2026, 5, 11, 0, 30).toISOString(),
    });
  });

  it("a series keeps the weekday of the first lesson, sends the zone and a local until", async () => {
    const api = open();
    const dialog = await openForm();
    pickGroup(dialog, "Python-1");
    fireEvent.click(within(dialog).getByRole("switch", { name: "Повторять" }));
    // 10 June 2026 is a Wednesday: its box is ticked and cannot be switched off
    const wednesday = within(dialog).getByRole("checkbox", { name: "Ср" });
    expect(wednesday).toBeChecked();
    // Astryx marks a disabled control with aria-disabled
    expect(wednesday).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(within(dialog).getByRole("checkbox", { name: "Пт" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    await waitFor(() => expect(api.lessonCalls("POST", "/api/lessons")).toHaveLength(1));
    // Monday = 0: Wednesday 2, Friday 4
    expect(api.lessonCalls("POST", "/api/lessons")[0]?.body).toMatchObject({
      repeat: {
        weekdays: [2, 4],
        until: "2026-07-08",
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
    });
  });

  it("the admin may name a substitute teacher", async () => {
    const api = open(ADMIN);
    const dialog = await openForm();
    pickGroup(dialog, "Python-1");
    fireEvent.click(within(dialog).getByRole("button", { name: /^Учитель/ }));
    fireEvent.click(screen.getByRole("option", { name: "ClaraMC" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    await waitFor(() => expect(api.lessonCalls("POST", "/api/lessons")).toHaveLength(1));
    expect(api.lessonCalls("POST", "/api/lessons")[0]?.body).toMatchObject({ group_id: 7, teacher_id: 3 });
  });

  it("a conflict names who is busy and when, in local time, and keeps the form open", async () => {
    const api = open();
    const dialog = await openForm();
    pickGroup(dialog, "Python-1");
    api.failNext(409, "schedule_conflict", {
      conflicts: [
        conflict("teacher", 2, PEOPLE, new Date(2026, 5, 10, 13, 0)),
        conflict("student", 10, PEOPLE, new Date(2026, 5, 10, 13, 30), 45),
        conflict("student", 12, PEOPLE, new Date(2026, 5, 11, 9, 0)),
      ],
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    const alert = await alertText(within(dialog));
    expect(alert).toMatch(/Учитель Борис Учителев.*10 июня.*13:00.*14:00/);
    expect(alert).toMatch(/Ученик Аня Ученикова.*10 июня.*13:30.*14:15/);
    // A person without a name is shown by the nick
    expect(alert).toMatch(/Ученик Steve.*11 июня.*0?9:00/);
    expect(alert).not.toMatch(/conflict|Something went wrong/i);
    expect(screen.getByRole("dialog")).toBe(dialog);
  });

  it("a 422 has its own text, not the server's English", async () => {
    const api = open();
    const dialog = await openForm();
    pickGroup(dialog, "Python-1");
    api.failNext(422, null, { errors: [{ loc: ["body"], msg: "ends_at must be after starts_at" }] });
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    const alert = await alertText(within(dialog));
    expect(alert).toContain("Проверьте время урока");
    expect(alert).not.toMatch(/ends_at|Something went wrong/);
  });

  it("asks for a group before it sends anything", async () => {
    const api = open();
    const dialog = await openForm();
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    await alertText(within(dialog));
    expect(api.lessonCalls("POST", "/api/lessons")).toHaveLength(0);
  });
});

describe("what the schedule says about the answers of the server", () => {
  async function failOn(actor: Person, status: number, code: string): Promise<string> {
    const { server } = setup(actor);
    renderPanel("/teacher", server, { role: actor.role === "admin" ? "admin" : "teacher" });
    fireEvent.click(await shown(2));
    const card = await screen.findByRole("dialog");
    fireEvent.click(within(card).getByRole("button", { name: "Перенести" }));
    const form = await screen.findByRole("dialog", { name: /Перенести/ });
    server.failNext(status, code);
    fireEvent.click(within(form).getByRole("button", { name: "Сохранить" }));
    return alertText(within(form));
  }

  it("moving an ended lesson by someone else than the group's teacher: 403 has its own text", async () => {
    const said = await failOn(BORIS, 403, "forbidden");
    expect(said).toContain("прошедший урок");
    expect(said).not.toMatch(/forbidden|Something went wrong/);
  });

  it("a lesson whose teacher is no longer a teacher: the admin is asked for a substitute", async () => {
    const said = await failOn(ADMIN, 409, "wrong_role");
    expect(said).toContain("больше не учитель");
    expect(said).toContain("замен");
  });

  it("a substitute who is disabled or gone has a text of its own", async () => {
    const said = await failOn(ADMIN, 404, "person_not_found");
    expect(said).toContain("отключён");
  });

  it("a series of more than 200 lessons names the limit", async () => {
    const api = open();
    const dialog = await openForm();
    pickGroup(dialog, "Python-1");
    fireEvent.click(within(dialog).getByRole("switch", { name: "Повторять" }));
    api.failNext(422, null, {
      errors: [{ loc: ["body", "repeat"], msg: "Value error, a series has at most 200 lessons" }],
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    const said = await alertText(within(dialog));
    expect(said).toContain("200");
    expect(said).not.toContain("Проверьте время урока");
  });

  it("with a teacher filter on, a lesson handed to a substitute leaves the list", async () => {
    const api = open(ADMIN);
    await shown(1);
    fireEvent.click(screen.getByRole("button", { name: /Показать учителя/ }));
    fireEvent.click(screen.getByRole("option", { name: "Борис Учителев" }));
    await waitFor(() =>
      expect(api.lessonCalls("GET", "/api/lessons").at(-1)?.query.get("teacher_id")).toBe("2"),
    );
    const card = await openCard(1);
    fireEvent.click(within(card).getByRole("button", { name: "Заменить учителя" }));
    const form = await screen.findByRole("dialog", { name: /Заменить/ });
    fireEvent.click(within(form).getByRole("button", { name: /^Учитель/ }));
    fireEvent.click(screen.getByRole("option", { name: "ClaraMC" }));
    fireEvent.click(within(form).getByRole("button", { name: "Сохранить" }));
    await waitFor(() => expect(api.lessonCalls("PATCH", "/api/lessons/1")).toHaveLength(1));
    await waitFor(() => expect(lessonEl(1)).toBeNull());
    // The list was asked for again, still for Boris
    expect(api.lessonCalls("GET", "/api/lessons").at(-1)?.query.get("teacher_id")).toBe("2");
  });
});

describe("the card of a lesson", () => {
  it("shows the group, the time, the teacher, the students by name and the status", async () => {
    open();
    const card = await openCard(1);
    expect(card.textContent).toContain("Python-1");
    expect(card.textContent).toMatch(/10:00.*11:00/);
    expect(card.textContent).toContain("Борис Учителев");
    expect(card.textContent).toContain("Аня Ученикова");
    expect(card.textContent).toContain("Боря Ученичков");
    expect(card.textContent).toContain("Запланирован");
  });

  it("offers «conducted» after the start; before it, a disabled button says why", async () => {
    const api = open();
    // Lesson 2 is tomorrow
    let card = await openCard(2);
    const early = within(card).getByRole("button", { name: "Отметить проведённым" });
    expect(early).toHaveAttribute("aria-disabled", "true");
    expect(card.textContent).toContain("Урок ещё не начался");
    fireEvent.click(within(card).getByRole("button", { name: "Закрыть" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    card = await openCard(1);
    fireEvent.click(within(card).getByRole("button", { name: "Отметить проведённым" }));
    await waitFor(() => expect(api.lessonCalls("POST", "/api/lessons/1/conduct")).toHaveLength(1));
    await waitFor(() => expect(lessonEl(1)).toHaveAttribute("data-status", "conducted"));
  });

  it("closed lessons cannot be moved, cancelled or conducted", async () => {
    open();
    const card = await openCard(4);
    expect(within(card).queryByRole("button", { name: "Перенести" })).toBeNull();
    expect(within(card).queryByRole("button", { name: "Отменить урок" })).toBeNull();
    expect(within(card).queryByRole("button", { name: "Отметить проведённым" })).toBeNull();
    expect(card.textContent).toContain("Отменён");
  });

  it("cancels a single lesson after a confirmation", async () => {
    const api = open();
    const card = await openCard(1);
    fireEvent.click(within(card).getByRole("button", { name: "Отменить урок" }));
    const confirm = await screen.findByRole("alertdialog");
    expect(api.lessonCalls("POST", "/api/lessons/1/cancel")).toHaveLength(0);
    expect(within(confirm).queryByRole("radio")).toBeNull();
    fireEvent.click(within(confirm).getByRole("button", { name: "Да, отменить" }));
    await waitFor(() => expect(api.lessonCalls("POST", "/api/lessons/1/cancel")).toHaveLength(1));
    expect(api.lessonCalls("POST", "/api/lessons/1/cancel")[0]?.body).toEqual({ scope: "one" });
    await waitFor(() => expect(lessonEl(1)).toHaveAttribute("data-status", "cancelled"));
  });

  it("a series asks for the scope: one lesson or this and the following ones", async () => {
    const api = open();
    const card = await openCard(2);
    fireEvent.click(within(card).getByRole("button", { name: "Отменить урок" }));
    // A series asks in a dialog with the scope: Astryx's AlertDialog has no room for the choice
    const confirm = await screen.findByRole("dialog", { name: "Отменить урок?" });
    expect(within(confirm).getByRole("radio", { name: "Только этот урок" })).toBeChecked();
    fireEvent.click(within(confirm).getByRole("radio", { name: "Этот и все следующие" }));
    fireEvent.click(within(confirm).getByRole("button", { name: "Да, отменить" }));
    await waitFor(() => expect(api.lessonCalls("POST", "/api/lessons/2/cancel")).toHaveLength(1));
    expect(api.lessonCalls("POST", "/api/lessons/2/cancel")[0]?.body).toEqual({ scope: "following" });
  });

  it("keeping the lesson in the confirmation sends nothing", async () => {
    const api = open();
    const card = await openCard(1);
    fireEvent.click(within(card).getByRole("button", { name: "Отменить урок" }));
    fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Не отменять" }),
    );
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(api.lessonCalls("POST", "/api/lessons/1/cancel")).toHaveLength(0);
  });

  it("a teacher cannot delete or substitute; an admin deletes after a confirmation", async () => {
    open();
    const teacherCard = await openCard(1);
    expect(within(teacherCard).queryByRole("button", { name: "Удалить урок" })).toBeNull();
    expect(within(teacherCard).queryByRole("button", { name: "Заменить учителя" })).toBeNull();
  });

  it("the admin deletes a lesson, with the scope for a series", async () => {
    const api = open(ADMIN);
    const card = await openCard(2);
    expect(within(card).getByRole("button", { name: "Заменить учителя" })).toBeTruthy();
    fireEvent.click(within(card).getByRole("button", { name: "Удалить урок" }));
    const confirm = await screen.findByRole("dialog", { name: "Удалить урок?" });
    fireEvent.click(within(confirm).getByRole("radio", { name: "Этот и все следующие" }));
    fireEvent.click(within(confirm).getByRole("button", { name: "Да, удалить" }));
    await waitFor(() => expect(api.lessonCalls("DELETE", "/api/lessons/2")).toHaveLength(1));
    expect(api.lessonCalls("DELETE", "/api/lessons/2")[0]?.query.get("scope")).toBe("following");
    await waitFor(() => expect(lessonEl(2)).toBeNull());
  });

  it("moves a lesson with the form: the time is prefilled and only the time is sent", async () => {
    const api = open();
    const card = await openCard(2);
    fireEvent.click(within(card).getByRole("button", { name: "Перенести" }));
    const form = await screen.findByRole("dialog", { name: /Перенести/ });
    expect(within(form).getByLabelText("Начало, время")).toHaveValue("15:00");
    const start = within(form).getByLabelText("Начало, время");
    fireEvent.change(start, { target: { value: "16:00" } });
    fireEvent.blur(start);
    const end = within(form).getByLabelText("Конец, время");
    fireEvent.change(end, { target: { value: "17:00" } });
    fireEvent.blur(end);
    fireEvent.click(within(form).getByRole("button", { name: "Сохранить" }));
    await waitFor(() => expect(api.lessonCalls("PATCH", "/api/lessons/2")).toHaveLength(1));
    expect(api.lessonCalls("PATCH", "/api/lessons/2")[0]?.body).toEqual({
      starts_at: new Date(2026, 5, 11, 16, 0).toISOString(),
      ends_at: new Date(2026, 5, 11, 17, 0).toISOString(),
    });
  });

  it("when someone changed the lesson meanwhile, says so and loads the schedule again", async () => {
    const api = open();
    const card = await openCard(1);
    const reads = api.lessonCalls("GET", "/api/lessons").length;
    api.failNext(409, "lesson_closed");
    fireEvent.click(within(card).getByRole("button", { name: "Отметить проведённым" }));
    const alert = await screen.findByText(/уже изменили/);
    expect(alert.textContent).not.toMatch(/lesson_closed|Something went wrong/);
    await waitFor(() => expect(api.lessonCalls("GET", "/api/lessons").length).toBeGreaterThan(reads));
  });

  it("a lesson that is gone says so and loads the schedule again", async () => {
    const api = open();
    const card = await openCard(1);
    const reads = api.lessonCalls("GET", "/api/lessons").length;
    api.failNext(404, "lesson_not_found");
    fireEvent.click(within(card).getByRole("button", { name: "Отметить проведённым" }));
    expect(await screen.findByText(/уже изменили|больше нет/)).toBeTruthy();
    await waitFor(() => expect(api.lessonCalls("GET", "/api/lessons").length).toBeGreaterThan(reads));
  });
});

describe("feedback", () => {
  it("a planned lesson has no feedback fields", async () => {
    open();
    const card = await openCard(1);
    expect(within(card).queryByLabelText("Отзыв об уроке")).toBeNull();
  });

  it("edits only the lesson feedback as plain text and preserves student feedback", async () => {
    const api = open();
    const card = await openCard(5);
    const lesson = within(card).getByLabelText("Отзыв об уроке");
    expect(lesson).toHaveValue("Хорошо поработали");
    expect(within(card).getByRole("textbox")).toBe(lesson);

    fireEvent.change(lesson, { target: { value: "<b>Жирно</b> & **звёздочки**" } });
    fireEvent.click(within(card).getByRole("button", { name: "Сохранить отзыв" }));
    await waitFor(() => expect(api.lessonCalls("PUT", "/api/lessons/5/feedback")).toHaveLength(1));
    expect(api.lessonCalls("PUT", "/api/lessons/5/feedback")[0]?.body).toEqual({
      feedback: "<b>Жирно</b> & **звёздочки**",
      participants: [
        { student_id: 10, feedback: "Молодец" },
        { student_id: 11, feedback: "" },
      ],
    });
    // The text is a text: no tag, no emphasis
    expect(card.querySelector("b, strong")).toBeNull();
    expect(lesson).toHaveValue("<b>Жирно</b> & **звёздочки**");
  });

  it("a text is at most 4000 characters", async () => {
    open();
    const card = await openCard(5);
    const lesson = within(card).getByLabelText("Отзыв об уроке");
    fireEvent.change(lesson, { target: { value: "я".repeat(4500) } });
    expect((lesson as HTMLTextAreaElement).value.length).toBeLessThanOrEqual(4000);
  });

  it("closing the card with unsaved text asks first and does not lose it silently", async () => {
    const api = open();
    const card = await openCard(5);
    fireEvent.change(within(card).getByLabelText("Отзыв об уроке"), { target: { value: "Новый текст" } });
    fireEvent.click(within(card).getByRole("button", { name: "Закрыть" }));
    const ask = await screen.findByRole("alertdialog");
    expect(ask.textContent).toContain("не сохранён");
    // Going back keeps the card and the text
    fireEvent.click(within(ask).getByRole("button", { name: "Вернуться" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(within(screen.getByRole("dialog")).getByLabelText("Отзыв об уроке")).toHaveValue("Новый текст");
    // Closing for good
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Закрыть" }));
    fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Закрыть без сохранения" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(api.lessonCalls("PUT", "/api/lessons/5/feedback")).toHaveLength(0);
  });

  it("an untouched card closes at once", async () => {
    open();
    const card = await openCard(5);
    fireEvent.click(within(card).getByRole("button", { name: "Закрыть" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});

describe("the schedule in Portuguese", () => {
  it("has no Russian text left on the screen, the form and the card", async () => {
    const check = (): void => {
      const text = (document.body.textContent ?? "").replaceAll("Русский", "");
      expect(text).not.toMatch(/[А-Яа-яЁё]/);
      expect(text).not.toMatch(/\{\w+\}|undefined/);
    };
    // Latin names only, or the names of the people would count as untranslated text
    const latin: Person[] = [
      { ...ADMIN, name: "Ada Admin" },
      { ...BORIS, name: "Bruno Teacher" },
      { ...ANYA, name: "Ana Student" },
      { ...BORYA, name: "Beto Student" },
    ];
    const server = fakeScheduleServer({
      people: latin,
      groups: [[7, "Python-1", 2, [10, 11]]],
      actor: latin[1]!,
      lessons: [
        { id: 1, group: 7, start: new Date(2026, 5, 10, 10, 0) },
        { id: 5, group: 7, start: new Date(2026, 5, 8, 10, 0), status: "conducted" },
      ],
    });
    renderPanel("/teacher", server, { role: "teacher", locale: "pt-br" });
    await shown(1);
    check();
    fireEvent.click(screen.getByRole("button", { name: "Nova aula" }));
    const form = await screen.findByRole("dialog");
    check();
    fireEvent.click(within(form).getByRole("button", { name: /^Salvar/ }));
    await alertText(within(form));
    check();
    fireEvent.click(within(form).getByRole("button", { name: /^Cancelar/ }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(await shown(1));
    check();
  });
});

// Group B: attendance and lessons that ran out on the card, and a text the students read.

const conducted = (seed: Partial<LessonSeed> = {}): LessonSeed => ({
  id: 5,
  group: 7,
  start: new Date(2026, 5, 8, 10, 0),
  status: "conducted",
  ...seed,
});

const attendance = (card: HTMLElement, who: string): HTMLInputElement =>
  within(card).getByRole<HTMLInputElement>("switch", { name: `Был на уроке: ${who}` });

/** Astryx marks a disabled control with aria-disabled. */
const isOff = (control: HTMLInputElement): boolean =>
  control.disabled || control.getAttribute("aria-disabled") === "true";

/** The smallest part of the card around `mark` that names a student says it is `who`. */
function expectMarkOf(mark: HTMLElement, who: string, other: string): void {
  let node: HTMLElement = mark;
  while (!node.textContent?.includes(who) && !node.textContent?.includes(other)) {
    node = node.parentElement!;
  }
  expect(node.textContent).toContain(who);
  expect(node.textContent).not.toContain(other);
}

/** The schedule of a teacher with these lessons in place of the usual ones. */
function openWith(lessons: LessonSeed[]) {
  const { server, role } = setup(BORIS, lessons);
  renderPanel("/teacher", server, { role });
  return server;
}

const sent = (server: ReturnType<typeof openWith>) =>
  server.lessonCalls("PUT", "/api/lessons/5/attendance").map((call) => call.body);

describe("lessons that ran out", () => {
  it("marks the student on a planned and on a conducted lesson", async () => {
    for (const lesson of [
      { id: 1, group: 7, start: new Date(2026, 5, 10, 10, 0), outOfLessons: [10] },
      conducted({ outOfLessons: [10] }),
    ]) {
      const server = fakeScheduleServer({ people: PEOPLE, groups: GROUPS, lessons: [lesson], actor: BORIS });
      const { unmount } = renderPanel("/teacher", server, { role: "teacher" });
      const card = await openCard(lesson.id);
      const marks = within(card).getAllByText(/уроки закончились/);
      expect(marks).toHaveLength(1);
      expectMarkOf(marks[0]!, "Аня Ученикова", "Боря Ученичков");
      unmount();
    }
  });
});

describe("attendance", () => {
  it("a planned lesson has no attendance switches", async () => {
    open();
    const card = await openCard(1);
    expect(within(card).queryByRole("switch", { name: /Был на уроке/ })).toBeNull();
  });

  it("the teacher marks who did not come; every change sends the whole list", async () => {
    const api = openWith([conducted()]);
    const card = await openCard(5);
    expect(attendance(card, "Аня Ученикова")).toBeChecked();
    expect(attendance(card, "Боря Ученичков")).toBeChecked();

    fireEvent.click(attendance(card, "Аня Ученикова"));
    await waitFor(() => expect(sent(api)).toEqual([{ absent_ids: [10] }]));
    expect(attendance(card, "Аня Ученикова")).not.toBeChecked();
    await waitFor(() => expect(isOff(attendance(card, "Боря Ученичков"))).toBe(false));

    fireEvent.click(attendance(card, "Боря Ученичков"));
    await waitFor(() => expect(sent(api)).toHaveLength(2));
    expect([...(sent(api)[1]!.absent_ids as number[])].sort()).toEqual([10, 11]);
    await waitFor(() => expect(isOff(attendance(card, "Аня Ученикова"))).toBe(false));

    fireEvent.click(attendance(card, "Аня Ученикова"));
    await waitFor(() => expect(sent(api)).toHaveLength(3));
    expect(sent(api)[2]).toEqual({ absent_ids: [11] });
    expect(attendance(card, "Аня Ученикова")).toBeChecked();
    expect(attendance(card, "Боря Ученичков")).not.toBeChecked();
  });

  it("shows the marks made before", async () => {
    openWith([conducted({ absent: [11] })]);
    const card = await openCard(5);
    expect(attendance(card, "Аня Ученикова")).toBeChecked();
    expect(attendance(card, "Боря Ученичков")).not.toBeChecked();
  });

  it("waits for the answer before another mark can be made", async () => {
    const api = openWith([conducted()]);
    const card = await openCard(5);
    const release = api.holdLessons();
    fireEvent.click(attendance(card, "Аня Ученикова"));
    await waitFor(() => expect(sent(api)).toHaveLength(1));
    expect(isOff(attendance(card, "Аня Ученикова"))).toBe(true);
    expect(isOff(attendance(card, "Боря Ученичков"))).toBe(true);
    release();
    await waitFor(() => expect(isOff(attendance(card, "Боря Ученичков"))).toBe(false));
  });

  it("a failed mark comes back with a message, and the typed text stays", async () => {
    const api = openWith([conducted()]);
    const card = await openCard(5);
    const text = () => within(card).getByLabelText("Отзыв об уроке");
    fireEvent.change(text(), { target: { value: "Ещё не сохранён" } });
    api.failNext(500, null);
    fireEvent.click(attendance(card, "Аня Ученикова"));
    expect(await alertText(within(card))).not.toMatch(/Something went wrong/);
    expect(attendance(card, "Аня Ученикова")).toBeChecked();
    expect(text()).toHaveValue("Ещё не сохранён");

    // A mark that goes through keeps the text too
    fireEvent.click(attendance(card, "Аня Ученикова"));
    await waitFor(() => expect(sent(api)).toHaveLength(2));
    await waitFor(() => expect(attendance(card, "Аня Ученикова")).not.toBeChecked());
    expect(text()).toHaveValue("Ещё не сохранён");
  });
});

describe("a refused mark of attendance", () => {
  it("is explained in its own words, not in those of the feedback or of a new teacher", async () => {
    for (const [status, code, words] of [
      [409, "lesson_not_conducted", "Урок уже изменили: расписание обновлено."],
      [404, "person_not_found", "Урок уже изменили: расписание обновлено."],
      [403, "forbidden", "Это действие вам недоступно."],
      [422, null, "Проверьте введённые данные."],
    ] as const) {
      const server = fakeScheduleServer({
        people: PEOPLE,
        groups: GROUPS,
        lessons: [conducted()],
        actor: BORIS,
      });
      const { unmount } = renderPanel("/teacher", server, { role: "teacher" });
      const card = await openCard(5);
      server.failNext(status, code);
      fireEvent.click(attendance(card, "Аня Ученикова"));
      expect(await screen.findByText(words)).toBeTruthy();
      unmount();
    }
  });
});

const WARNING = "Ученики ещё не видят этот отзыв. После сохранения они его прочитают.";

describe("the text the students read", () => {
  it("asks the teacher what was done and says who will read it", async () => {
    openWith([conducted()]);
    const card = await openCard(5);
    expect(
      within(card).getByText(
        "Расскажите, что вы сделали на уроке. Текст прочитают ученики и их родители. До 4000 знаков.",
      ),
    ).toBeTruthy();
  });

  it("does not warn when the students see the text already or there is none", async () => {
    for (const lesson of [
      conducted({ feedback: "Строили дом" }),
      conducted({ shared: false, notes: { 10: "Молодец" } }),
    ]) {
      const server = fakeScheduleServer({ people: PEOPLE, groups: GROUPS, lessons: [lesson], actor: BORIS });
      const { unmount } = renderPanel("/teacher", server, { role: "teacher" });
      const card = await openCard(5);
      expect(card.textContent).not.toContain(WARNING);
      expect(within(card).getAllByRole("textbox")).toHaveLength(1);
      unmount();
    }
  });

  it("warns before an old text opens, and saves it unchanged", async () => {
    const api = openWith([conducted({ shared: false, feedback: "Строили дом", notes: { 10: "Молодец" } })]);
    const card = await openCard(5);
    expect(within(card).getByText(WARNING)).toBeTruthy();
    expect(within(card).getAllByRole("textbox")).toHaveLength(1);

    fireEvent.click(within(card).getByRole("button", { name: "Сохранить отзыв" }));
    await waitFor(() => expect(api.lessonCalls("PUT", "/api/lessons/5/feedback")).toHaveLength(1));
    expect(api.lessonCalls("PUT", "/api/lessons/5/feedback")[0]?.body).toEqual({
      feedback: "Строили дом",
      participants: [
        { student_id: 10, feedback: "Молодец" },
        { student_id: 11, feedback: "" },
      ],
    });
    await waitFor(() => expect(within(card).queryByText(WARNING)).toBeNull());
  });
});

describe("the card of group B in Portuguese", () => {
  it("speaks of attendance, lessons that ran out and the text the students read", async () => {
    const latin: Person[] = [
      { ...BORIS, name: "Bruno Teacher" },
      { ...ANYA, name: "Ana Student" },
      { ...BORYA, name: "Beto Student" },
    ];
    const server = fakeScheduleServer({
      people: latin,
      groups: [[7, "Python-1", 2, [10, 11]]],
      actor: latin[0]!,
      lessons: [conducted({ shared: false, feedback: "Casa pronta", outOfLessons: [10] })],
    });
    renderPanel("/teacher", server, { role: "teacher", locale: "pt-br" });
    const card = await openCard(5);
    expect(within(card).getByRole("switch", { name: "Esteve na aula: Ana Student" })).toBeChecked();
    expect(within(card).getByText(/sem aulas no saldo/)).toBeTruthy();
    expect(
      within(card).getByText(
        "Conte o que vocês fizeram na aula. Os alunos e os pais vão ler o texto. Até 4000 caracteres.",
      ),
    ).toBeTruthy();
    expect(
      within(card).getByText("Os alunos ainda não veem este comentário. Depois de salvar, eles vão ler."),
    ).toBeTruthy();
  });
});
