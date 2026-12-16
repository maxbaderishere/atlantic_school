// The schedule tab with the real calendar: what a teacher and an admin see, the form, the card, the
// errors. The clock is fixed (Wednesday 10 June 2026, 12:30 local) and every lesson is built from local
// wall-clock times, so the expectations hold in any time zone of the machine.
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ADMIN, ANYA, BORIS, BORYA, CLARA, NAMELESS } from "./fake-panel-server.ts";
import { conflict, fakeScheduleServer } from "./fake-schedule-server.ts";
import type { LessonSeed, Person } from "./fake-schedule-server.ts";
import { renderPanel } from "./render-panel.tsx";

// The calendar is a lazy chunk; loading it here keeps its cold start out of the waits of the tests
const CALENDAR = "../../../src/features/teacher/schedule/ScheduleCalendar.tsx";
try {
  await import(/* @vite-ignore */ CALENDAR);
} catch {
  // not written yet: the tests fail for that, as expected
}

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

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 5, 10, 12, 30) });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("schedule, the teacher", () => {
  it.fails("sees own lessons of the week; the calendar asks for that week and names the zone", async () => {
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

  it.fails("has no teacher filter; the admin has one", async () => {
    open();
    await shown(1);
    expect(screen.queryByRole("button", { name: /Показать учителя/ })).toBeNull();
  });

  it.fails("a status is readable without colour: text for conducted and cancelled", async () => {
    open();
    const cancelled = await shown(4);
    expect(cancelled.textContent).toContain("Отменён");
    expect(cancelled).toHaveAttribute("data-status", "cancelled");
    expect((await shown(5)).textContent).toContain("Проведён");
    expect(lessonEl(1)).toHaveAttribute("data-status", "planned");
  });

  it.fails("goes to the next week and asks for it", async () => {
    const api = open();
    await shown(1);
    fireEvent.click(screen.getByRole("button", { name: "Вперёд" }));
    await waitFor(() => expect(lessonEl(6)).not.toBeNull());
    expect(lessonEl(1)).toBeNull();
    const calls = api.lessonCalls("GET", "/api/lessons");
    expect(calls.at(-1)?.query.get("from")).toBe(new Date(2026, 5, 15).toISOString());
  });

  it.fails("ignores the late answer of an older range", async () => {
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

  it.fails("the weekly view is the default, and day and month are one click away", async () => {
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
  it.fails("sees all lessons, each teacher by name in text, and filters by one teacher", async () => {
    const api = open(ADMIN);
    expect((await shown(1)).textContent).toContain("Борис Учителев");
    expect((await shown(3)).textContent).toContain("ClaraMC");
    fireEvent.click(screen.getByRole("button", { name: /Показать учителя/ }));
    fireEvent.click(screen.getByRole("option", { name: "ClaraMC" }));
    await waitFor(() => expect(lessonEl(1)).toBeNull());
    expect(lessonEl(3)).not.toBeNull();
    expect(api.lessonCalls("GET", "/api/lessons").at(-1)?.query.get("teacher_id")).toBe("3");
  });

  it.fails("gives every teacher a colour of their own, the same on every load", async () => {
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
  it.fails("a teacher picks only own groups and has no substitute teacher", async () => {
    open();
    const dialog = await openForm();
    fireEvent.click(within(dialog).getByRole("button", { name: /^Группа/ }));
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Python-1"]);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(within(dialog).queryByRole("button", { name: /^Учитель/ })).toBeNull();
  });

  it.fails("the button starts at the next full hour for an hour and sends aware times", async () => {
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

  it.fails("an end past midnight is sent as the next day", async () => {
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

  it.fails("a series keeps the weekday of the first lesson, sends the zone and a local until", async () => {
    const api = open();
    const dialog = await openForm();
    pickGroup(dialog, "Python-1");
    fireEvent.click(within(dialog).getByRole("switch", { name: "Повторять" }));
    // 10 June 2026 is a Wednesday: its box is ticked and cannot be switched off
    const wednesday = within(dialog).getByRole("checkbox", { name: "Ср" });
    expect(wednesday).toBeChecked();
    expect(wednesday).toBeDisabled();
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

  it.fails("the admin may name a substitute teacher", async () => {
    const api = open(ADMIN);
    const dialog = await openForm();
    pickGroup(dialog, "Python-1");
    fireEvent.click(within(dialog).getByRole("button", { name: /^Учитель/ }));
    fireEvent.click(screen.getByRole("option", { name: "ClaraMC" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    await waitFor(() => expect(api.lessonCalls("POST", "/api/lessons")).toHaveLength(1));
    expect(api.lessonCalls("POST", "/api/lessons")[0]?.body).toMatchObject({ group_id: 7, teacher_id: 3 });
  });

  it.fails("a conflict names who is busy and when, in local time, and keeps the form open", async () => {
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
    const alert = await within(dialog).findByRole("alert");
    expect(alert.textContent).toMatch(/Учитель Борис Учителев.*10 июня.*13:00.*14:00/);
    expect(alert.textContent).toMatch(/Ученик Аня Ученикова.*10 июня.*13:30.*14:15/);
    // A person without a name is shown by the nick
    expect(alert.textContent).toMatch(/Ученик Steve.*11 июня.*0?9:00/);
    expect(alert.textContent).not.toMatch(/conflict|Something went wrong/i);
    expect(screen.getByRole("dialog")).toBe(dialog);
  });

  it.fails("a 422 has its own text, not the server's English", async () => {
    const api = open();
    const dialog = await openForm();
    pickGroup(dialog, "Python-1");
    api.failNext(422, null, { errors: [{ loc: ["body"], msg: "ends_at must be after starts_at" }] });
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    const alert = await within(dialog).findByRole("alert");
    expect(alert.textContent).toContain("Проверьте время урока");
    expect(alert.textContent).not.toMatch(/ends_at|Something went wrong/);
  });

  it.fails("asks for a group before it sends anything", async () => {
    const api = open();
    const dialog = await openForm();
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    expect(await within(dialog).findByRole("alert")).toBeTruthy();
    expect(api.lessonCalls("POST", "/api/lessons")).toHaveLength(0);
  });
});

describe("the card of a lesson", () => {
  it.fails("shows the group, the time, the teacher, the students by name and the status", async () => {
    open();
    const card = await openCard(1);
    expect(card.textContent).toContain("Python-1");
    expect(card.textContent).toMatch(/10:00.*11:00/);
    expect(card.textContent).toContain("Борис Учителев");
    expect(card.textContent).toContain("Аня Ученикова");
    expect(card.textContent).toContain("Боря Ученичков");
    expect(card.textContent).toContain("Запланирован");
  });

  it.fails("offers «conducted» after the start; before it, a disabled button says why", async () => {
    const api = open();
    // Lesson 2 is tomorrow
    let card = await openCard(2);
    const early = within(card).getByRole("button", { name: "Отметить проведённым" });
    expect(early).toBeDisabled();
    expect(card.textContent).toContain("Урок ещё не начался");
    fireEvent.click(within(card).getByRole("button", { name: "Закрыть" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    card = await openCard(1);
    fireEvent.click(within(card).getByRole("button", { name: "Отметить проведённым" }));
    await waitFor(() => expect(api.lessonCalls("POST", "/api/lessons/1/conduct")).toHaveLength(1));
    await waitFor(() => expect(lessonEl(1)).toHaveAttribute("data-status", "conducted"));
  });

  it.fails("closed lessons cannot be moved, cancelled or conducted", async () => {
    open();
    const card = await openCard(4);
    expect(within(card).queryByRole("button", { name: "Перенести" })).toBeNull();
    expect(within(card).queryByRole("button", { name: "Отменить урок" })).toBeNull();
    expect(within(card).queryByRole("button", { name: "Отметить проведённым" })).toBeNull();
    expect(card.textContent).toContain("Отменён");
  });

  it.fails("cancels a single lesson after a confirmation", async () => {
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

  it.fails("a series asks for the scope: one lesson or this and the following ones", async () => {
    const api = open();
    const card = await openCard(2);
    fireEvent.click(within(card).getByRole("button", { name: "Отменить урок" }));
    const confirm = await screen.findByRole("alertdialog");
    expect(within(confirm).getByRole("radio", { name: "Только этот урок" })).toBeChecked();
    fireEvent.click(within(confirm).getByRole("radio", { name: "Этот и все следующие" }));
    fireEvent.click(within(confirm).getByRole("button", { name: "Да, отменить" }));
    await waitFor(() => expect(api.lessonCalls("POST", "/api/lessons/2/cancel")).toHaveLength(1));
    expect(api.lessonCalls("POST", "/api/lessons/2/cancel")[0]?.body).toEqual({ scope: "following" });
  });

  it.fails("keeping the lesson in the confirmation sends nothing", async () => {
    const api = open();
    const card = await openCard(1);
    fireEvent.click(within(card).getByRole("button", { name: "Отменить урок" }));
    fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Не отменять" }),
    );
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(api.lessonCalls("POST", "/api/lessons/1/cancel")).toHaveLength(0);
  });

  it.fails("a teacher cannot delete or substitute; an admin deletes after a confirmation", async () => {
    open();
    const teacherCard = await openCard(1);
    expect(within(teacherCard).queryByRole("button", { name: "Удалить урок" })).toBeNull();
    expect(within(teacherCard).queryByRole("button", { name: "Заменить учителя" })).toBeNull();
  });

  it.fails("the admin deletes a lesson, with the scope for a series", async () => {
    const api = open(ADMIN);
    const card = await openCard(2);
    expect(within(card).getByRole("button", { name: "Заменить учителя" })).toBeTruthy();
    fireEvent.click(within(card).getByRole("button", { name: "Удалить урок" }));
    const confirm = await screen.findByRole("alertdialog");
    fireEvent.click(within(confirm).getByRole("radio", { name: "Этот и все следующие" }));
    fireEvent.click(within(confirm).getByRole("button", { name: "Да, удалить" }));
    await waitFor(() => expect(api.lessonCalls("DELETE", "/api/lessons/2")).toHaveLength(1));
    expect(api.lessonCalls("DELETE", "/api/lessons/2")[0]?.query.get("scope")).toBe("following");
    await waitFor(() => expect(lessonEl(2)).toBeNull());
  });

  it.fails("moves a lesson with the form: the time is prefilled and only the time is sent", async () => {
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

  it.fails("when someone changed the lesson meanwhile, says so and loads the schedule again", async () => {
    const api = open();
    const card = await openCard(1);
    const reads = api.lessonCalls("GET", "/api/lessons").length;
    api.failNext(409, "lesson_closed");
    fireEvent.click(within(card).getByRole("button", { name: "Отметить проведённым" }));
    const alert = await screen.findByText(/уже изменили/);
    expect(alert.textContent).not.toMatch(/lesson_closed|Something went wrong/);
    await waitFor(() => expect(api.lessonCalls("GET", "/api/lessons").length).toBeGreaterThan(reads));
  });

  it.fails("a lesson that is gone says so and loads the schedule again", async () => {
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
  it.fails("a planned lesson has no feedback fields", async () => {
    open();
    const card = await openCard(1);
    expect(within(card).queryByLabelText("Отзыв об уроке")).toBeNull();
  });

  it.fails("a conducted lesson shows the saved texts and saves new ones as plain text", async () => {
    const api = open();
    const card = await openCard(5);
    const lesson = within(card).getByLabelText("Отзыв об уроке");
    expect(lesson).toHaveValue("Хорошо поработали");
    expect(within(card).getByLabelText("Отзыв: Аня Ученикова")).toHaveValue("Молодец");
    expect(within(card).getByLabelText("Отзыв: Боря Ученичков")).toHaveValue("");

    fireEvent.change(lesson, { target: { value: "<b>Жирно</b> & **звёздочки**" } });
    fireEvent.change(within(card).getByLabelText("Отзыв: Боря Ученичков"), { target: { value: "Опоздал" } });
    fireEvent.click(within(card).getByRole("button", { name: "Сохранить отзыв" }));
    await waitFor(() => expect(api.lessonCalls("PUT", "/api/lessons/5/feedback")).toHaveLength(1));
    expect(api.lessonCalls("PUT", "/api/lessons/5/feedback")[0]?.body).toEqual({
      feedback: "<b>Жирно</b> & **звёздочки**",
      participants: [
        { student_id: 10, feedback: "Молодец" },
        { student_id: 11, feedback: "Опоздал" },
      ],
    });
    // The text is a text: no tag, no emphasis
    expect(card.querySelector("b, strong")).toBeNull();
    expect(lesson).toHaveValue("<b>Жирно</b> & **звёздочки**");
  });

  it.fails("a text is at most 4000 characters", async () => {
    open();
    const card = await openCard(5);
    const lesson = within(card).getByLabelText("Отзыв об уроке");
    fireEvent.change(lesson, { target: { value: "я".repeat(4500) } });
    expect((lesson as HTMLTextAreaElement).value.length).toBeLessThanOrEqual(4000);
  });

  it.fails("closing the card with unsaved text asks first and does not lose it silently", async () => {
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

  it.fails("an untouched card closes at once", async () => {
    open();
    const card = await openCard(5);
    fireEvent.click(within(card).getByRole("button", { name: "Закрыть" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});

describe("the schedule in Portuguese", () => {
  it.fails("has no Russian text left on the screen, the form and the card", async () => {
    const check = (): void => {
      const text = (document.body.textContent ?? "").replace("Русский", "");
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
    expect(await within(form).findByRole("alert")).toBeTruthy();
    check();
    fireEvent.click(within(form).getByRole("button", { name: /^Cancelar/ }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(await shown(1));
    check();
  });
});
