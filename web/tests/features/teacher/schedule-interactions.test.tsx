// The schedule page against a small fake of the calendar: FullCalendar's geometry does not work in
// jsdom, so a click on a slot and a drag are made by calling the callbacks the page gives the calendar.
// The clock is fixed (Wednesday 10 June 2026, 12:30 local).
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { ADMIN, ANYA, BORIS, BORYA, CLARA } from "./fake-panel-server.ts";
import { conflict, fakeScheduleServer } from "./fake-schedule-server.ts";
import type { LessonSeed } from "./fake-schedule-server.ts";
import { renderPanel } from "./render-panel.tsx";
import { warmUpSchedule, WARM_UP_TIMEOUT_MS } from "./warm-up.tsx";

// The props of the calendar as the page gives them (the page's own type is checked by the compiler)
interface FakeLesson {
  id: number;
  start: Date;
  end: Date;
  status: string;
  editable: boolean;
}
interface FakeProps {
  lessons: FakeLesson[];
  view: string;
  onRange: (range: { start: Date; end: Date; title: string }) => void;
  onSlotClick: (date: Date, allDay: boolean) => void;
  onLessonClick: (id: number) => void;
  onLessonDrop: (change: { id: number; start: Date; end: Date; revert: () => void }) => void;
}

const bridge = vi.hoisted(() => ({ props: null as FakeProps | null }));

vi.mock("../../../src/features/teacher/schedule/ScheduleCalendar.tsx", async () => {
  const { createElement, useEffect, useRef } = await import("react");
  function FakeCalendar(props: FakeProps) {
    bridge.props = props;
    const reported = useRef(false);
    useEffect(() => {
      // The calendar reports the range it shows when it opens: the week of 8 June
      if (!reported.current) {
        reported.current = true;
        props.onRange({ start: new Date(2026, 5, 8), end: new Date(2026, 5, 15), title: "week" });
      }
    });
    return createElement(
      "ul",
      { "aria-label": "fake calendar" },
      props.lessons.map((lesson) =>
        createElement(
          "li",
          { key: lesson.id, "data-lesson-id": lesson.id, "data-status": lesson.status },
          `${lesson.id}:${lesson.editable ? "editable" : "fixed"}`,
        ),
      ),
    );
  }
  return { ScheduleCalendar: FakeCalendar };
});

const PEOPLE = [ADMIN, BORIS, CLARA, ANYA, BORYA];
const GROUPS: [number, string, number, number[]][] = [
  [7, "Python-1", 2, [10, 11]],
  [8, "Minecraft", 3, [10]],
];
const LESSONS: LessonSeed[] = [
  { id: 1, group: 7, start: new Date(2026, 5, 10, 10, 0) },
  { id: 2, group: 7, start: new Date(2026, 5, 11, 15, 0), series: "s1" },
  { id: 4, group: 7, start: new Date(2026, 5, 9, 14, 0), status: "cancelled" },
  { id: 5, group: 7, start: new Date(2026, 5, 8, 10, 0), status: "conducted" },
];

function open() {
  const server = fakeScheduleServer({ people: PEOPLE, groups: GROUPS, lessons: LESSONS, actor: BORIS });
  renderPanel("/teacher", server, { role: "teacher" });
  return server;
}

const props = (): FakeProps => bridge.props!;
const item = (id: number): HTMLElement | null => document.querySelector(`[data-lesson-id="${id}"]`);

async function ready(): Promise<void> {
  await waitFor(() => expect(item(1)).not.toBeNull());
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

// The fake calendar always shows the week of 8 June 2026
beforeAll(() => warmUpSchedule(new Date(2026, 5, 10, 10, 0)), WARM_UP_TIMEOUT_MS);

beforeEach(() => {
  bridge.props = null;
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 5, 10, 12, 30) });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("a click on an empty slot", () => {
  it("opens the form with that start and an hour, and creates the lesson", async () => {
    const api = open();
    await ready();
    act(() => props().onSlotClick(new Date(2026, 5, 12, 15, 0), false));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText("Начало, время")).toHaveValue("15:00");
    expect(within(dialog).getByLabelText("Конец, время")).toHaveValue("16:00");
    pickGroup(dialog, "Python-1");
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    await waitFor(() => expect(api.lessonCalls("POST", "/api/lessons")).toHaveLength(1));
    expect(api.lessonCalls("POST", "/api/lessons")[0]?.body).toEqual({
      group_id: 7,
      starts_at: new Date(2026, 5, 12, 15, 0).toISOString(),
      ends_at: new Date(2026, 5, 12, 16, 0).toISOString(),
    });
  });

  it("a click at 23:30 ends in the next day", async () => {
    open();
    await ready();
    act(() => props().onSlotClick(new Date(2026, 5, 12, 23, 30), false));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText("Конец, время")).toHaveValue("00:30");
  });

  it("a day of the month view has no time: today it is the next full hour, another day 10:00", async () => {
    open();
    await ready();
    act(() => props().onSlotClick(new Date(2026, 5, 10), true));
    let dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText("Начало, время")).toHaveValue("13:00");
    fireEvent.click(within(dialog).getByRole("button", { name: "Отмена" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    act(() => props().onSlotClick(new Date(2026, 5, 20), true));
    dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText("Начало, время")).toHaveValue("10:00");
  });

  it("the button after 23:00 does not propose a time that has passed", async () => {
    vi.setSystemTime(new Date(2026, 5, 10, 23, 10));
    const api = open();
    await ready();
    fireEvent.click(screen.getByRole("button", { name: "Новый урок" }));
    const dialog = await screen.findByRole("dialog");
    pickGroup(dialog, "Python-1");
    fireEvent.click(within(dialog).getByRole("button", { name: "Сохранить" }));
    await waitFor(() => expect(api.lessonCalls("POST", "/api/lessons")).toHaveLength(1));
    // Not 10:00 of today, which has passed: 10:00 of tomorrow, for an hour
    expect(api.lessonCalls("POST", "/api/lessons")[0]?.body).toMatchObject({
      starts_at: new Date(2026, 5, 11, 10, 0).toISOString(),
      ends_at: new Date(2026, 5, 11, 11, 0).toISOString(),
    });
  });
});

describe("dragging a lesson", () => {
  it("only planned lessons can be dragged or resized", async () => {
    open();
    await ready();
    const byId = new Map(props().lessons.map((lesson) => [lesson.id, lesson]));
    expect(byId.get(1)?.editable).toBe(true);
    expect(byId.get(2)?.editable).toBe(true);
    expect(byId.get(4)?.editable).toBe(false);
    expect(byId.get(5)?.editable).toBe(false);
  });

  it("moves the lesson, locks it while the request runs, then takes the server's answer", async () => {
    const api = open();
    await ready();
    const release = api.holdLessons();
    const revert = vi.fn();
    act(() =>
      props().onLessonDrop({
        id: 2,
        start: new Date(2026, 5, 12, 16, 0),
        end: new Date(2026, 5, 12, 17, 30),
        revert,
      }),
    );
    await waitFor(() => expect(api.lessonCalls("PATCH", "/api/lessons/2")).toHaveLength(1));
    expect(api.lessonCalls("PATCH", "/api/lessons/2")[0]?.body).toEqual({
      starts_at: new Date(2026, 5, 12, 16, 0).toISOString(),
      ends_at: new Date(2026, 5, 12, 17, 30).toISOString(),
    });
    // While the request runs the lesson cannot be dragged again
    expect(props().lessons.find((l) => l.id === 2)?.editable).toBe(false);
    release();
    await waitFor(() => expect(props().lessons.find((l) => l.id === 2)?.editable).toBe(true));
    expect(
      props()
        .lessons.find((l) => l.id === 2)
        ?.start.getTime(),
    ).toBe(new Date(2026, 5, 12, 16, 0).getTime());
    expect(revert).not.toHaveBeenCalled();
  });

  it("a conflict puts the lesson back and explains who is busy", async () => {
    const api = open();
    await ready();
    api.failNext(409, "schedule_conflict", {
      conflicts: [conflict("student", 10, PEOPLE, new Date(2026, 5, 12, 16, 0))],
    });
    const revert = vi.fn();
    act(() =>
      props().onLessonDrop({
        id: 2,
        start: new Date(2026, 5, 12, 16, 0),
        end: new Date(2026, 5, 12, 17, 0),
        revert,
      }),
    );
    await waitFor(() => expect(revert).toHaveBeenCalledTimes(1));
    const alert = await alertText(screen);
    expect(alert).toMatch(/Ученик Аня Ученикова.*12 июня.*16:00.*17:00/);
    expect(alert).not.toMatch(/Something went wrong/);
    expect(
      props()
        .lessons.find((l) => l.id === 2)
        ?.start.getTime(),
    ).toBe(new Date(2026, 5, 11, 15, 0).getTime());
    expect(props().lessons.find((l) => l.id === 2)?.editable).toBe(true);
  });

  it("a lesson changed meanwhile goes back, is explained and the schedule is read again", async () => {
    const api = open();
    await ready();
    const reads = api.lessonCalls("GET", "/api/lessons").length;
    api.failNext(409, "lesson_closed");
    const revert = vi.fn();
    act(() =>
      props().onLessonDrop({
        id: 2,
        start: new Date(2026, 5, 12, 16, 0),
        end: new Date(2026, 5, 12, 17, 0),
        revert,
      }),
    );
    await waitFor(() => expect(revert).toHaveBeenCalledTimes(1));
    expect(await alertText(screen)).toContain("уже изменили");
    await waitFor(() => expect(api.lessonCalls("GET", "/api/lessons").length).toBeGreaterThan(reads));
  });

  it("a lost connection puts the lesson back and says so", async () => {
    const api = open();
    await ready();
    api.failNext(500, null);
    const revert = vi.fn();
    act(() =>
      props().onLessonDrop({
        id: 1,
        start: new Date(2026, 5, 10, 11, 0),
        end: new Date(2026, 5, 10, 12, 0),
        revert,
      }),
    );
    await waitFor(() => expect(revert).toHaveBeenCalledTimes(1));
    await alertText(screen);
  });
});

describe("what the calendar shows", () => {
  it("the page reads the range the calendar reports, never more than 100 days", async () => {
    const api = open();
    await ready();
    act(() => props().onRange({ start: new Date(2026, 5, 29), end: new Date(2026, 6, 6), title: "next" }));
    await waitFor(() => expect(api.lessonCalls("GET", "/api/lessons")).toHaveLength(2));
    const last = api.lessonCalls("GET", "/api/lessons").at(-1)!.query;
    expect(last.get("from")).toBe(new Date(2026, 5, 29).toISOString());
    expect(last.get("to")).toBe(new Date(2026, 6, 6).toISOString());

    act(() => props().onRange({ start: new Date(2026, 5, 1), end: new Date(2027, 5, 1), title: "year" }));
    await waitFor(() => expect(api.lessonCalls("GET", "/api/lessons")).toHaveLength(3));
    const wide = api.lessonCalls("GET", "/api/lessons").at(-1)!.query;
    const days = (new Date(wide.get("to")!).getTime() - new Date(wide.get("from")!).getTime()) / 86_400_000;
    expect(days).toBeLessThanOrEqual(100);
  });

  it("a click on a lesson opens its card", async () => {
    open();
    await ready();
    act(() => props().onLessonClick(1));
    const card = await screen.findByRole("dialog");
    expect(card.textContent).toContain("Python-1");
  });
});
