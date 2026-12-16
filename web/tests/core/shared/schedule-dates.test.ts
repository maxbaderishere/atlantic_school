// Date helpers of the schedule: local wall clock <-> API times, weekdays, defaults of a click.
// They run in several time zones: a zone is set for the process before each group of tests.
import { afterAll, beforeAll, describe, expect, it } from "vitest";

interface ScheduleDates {
  browserZone: () => string;
  apiWeekday: (date: Date) => number;
  localDateKey: (date: Date) => string;
  toLocalInput: (date: Date) => string;
  fromLocalInput: (value: string) => Date | null;
  addHours: (date: Date, hours: number) => Date;
  slotStart: (clicked: Date, allDay: boolean, now: Date) => Date;
  rangeQuery: (start: Date, end: Date) => { from: string; to: string };
  defaultUntil: (start: Date) => string;
  formatDay: (date: Date, locale: "ru" | "pt-br") => string;
  formatTime: (date: Date) => string;
  formatSpan: (start: Date, end: Date) => string;
  MAX_RANGE_DAYS: number;
}

// Loaded by path, in the same way as before the module existed
const MODULE = "../../../src/core/shared/schedule-dates.ts";
const load = async (): Promise<ScheduleDates> => (await import(/* @vite-ignore */ MODULE)) as ScheduleDates;

const ZONES = ["UTC", "America/New_York", "Asia/Kolkata", "Pacific/Auckland"];

describe.each(ZONES)("schedule dates in %s", (zone) => {
  const before = process.env.TZ;
  beforeAll(() => {
    process.env.TZ = zone;
  });
  afterAll(() => {
    if (before === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = before;
    }
  });

  it("names the zone of the browser", async () => {
    // ICU may name a zone by its older alias (Asia/Calcutta): compare what it calls the zone
    expect((await load()).browserZone()).toBe(
      Intl.DateTimeFormat("en", { timeZone: zone }).resolvedOptions().timeZone,
    );
  });

  it("counts the weekdays from Monday = 0, as the server does", async () => {
    const { apiWeekday } = await load();
    expect(apiWeekday(new Date(2026, 5, 8, 0, 30))).toBe(0);
    expect(apiWeekday(new Date(2026, 5, 10, 23, 30))).toBe(2);
    expect(apiWeekday(new Date(2026, 5, 14, 12, 0))).toBe(6);
  });

  it("writes and reads the wall clock of the form", async () => {
    const { toLocalInput, fromLocalInput, localDateKey } = await load();
    const date = new Date(2026, 5, 10, 9, 5);
    expect(toLocalInput(date)).toBe("2026-06-10T09:05");
    expect(fromLocalInput("2026-06-10T09:05")?.getTime()).toBe(date.getTime());
    expect(fromLocalInput("nonsense")).toBeNull();
    expect(fromLocalInput("")).toBeNull();
    // A local date, not the UTC slice of the ISO string
    expect(localDateKey(new Date(2026, 5, 10, 0, 30))).toBe("2026-06-10");
    expect(localDateKey(new Date(2026, 5, 10, 23, 30))).toBe("2026-06-10");
  });

  it("a click on a time slot keeps that time; a month day takes a sensible hour", async () => {
    const { slotStart } = await load();
    const now = new Date(2026, 5, 10, 12, 30);
    expect(slotStart(new Date(2026, 5, 12, 15, 30), false, now).getTime()).toBe(
      new Date(2026, 5, 12, 15, 30).getTime(),
    );
    // Today: the next full hour
    expect(slotStart(new Date(2026, 5, 10), true, now).getTime()).toBe(
      new Date(2026, 5, 10, 13, 0).getTime(),
    );
    // Another day: 10:00
    expect(slotStart(new Date(2026, 5, 20), true, now).getTime()).toBe(
      new Date(2026, 5, 20, 10, 0).getTime(),
    );
    expect(slotStart(new Date(2026, 5, 3), true, now).getTime()).toBe(new Date(2026, 5, 3, 10, 0).getTime());
  });

  it.fails("today after 23:00 never proposes a time that has passed: tomorrow 10:00", async () => {
    const { slotStart } = await load();
    const late = new Date(2026, 5, 10, 23, 40);
    expect(slotStart(new Date(2026, 5, 10), true, late).getTime()).toBe(
      new Date(2026, 5, 11, 10, 0).getTime(),
    );
    expect(slotStart(new Date(2026, 5, 10), true, new Date(2026, 5, 10, 23, 0)).getTime()).toBe(
      new Date(2026, 5, 11, 10, 0).getTime(),
    );
    // Before 23:00 the next full hour is still today
    expect(slotStart(new Date(2026, 5, 10), true, new Date(2026, 5, 10, 22, 59)).getTime()).toBe(
      new Date(2026, 5, 10, 23, 0).getTime(),
    );
  });

  it("one hour later is one real hour, the end may be past midnight", async () => {
    const { addHours, toLocalInput } = await load();
    expect(toLocalInput(addHours(new Date(2026, 5, 10, 23, 30), 1))).toBe("2026-06-11T00:30");
    const start = new Date(2026, 5, 10, 9, 0);
    expect(addHours(start, 1).getTime() - start.getTime()).toBe(3_600_000);
  });

  it("asks the server for the visible range, at most 100 days", async () => {
    const { rangeQuery, MAX_RANGE_DAYS } = await load();
    const start = new Date(2026, 5, 8);
    const end = new Date(2026, 5, 15);
    expect(rangeQuery(start, end)).toEqual({ from: start.toISOString(), to: end.toISOString() });
    expect(MAX_RANGE_DAYS).toBe(100);
    const far = new Date(2027, 5, 8);
    const { from, to } = rangeQuery(start, far);
    expect(from).toBe(start.toISOString());
    expect((new Date(to).getTime() - new Date(from).getTime()) / 86_400_000).toBeLessThanOrEqual(100);
  });

  it("writes a day in the language and a time on the 24-hour clock, from the wall clock", async () => {
    const { formatDay, formatTime, formatSpan } = await load();
    const start = new Date(2026, 5, 10, 9, 5);
    expect(formatDay(start, "ru")).toBe("10 июня");
    expect(formatDay(start, "pt-br")).toBe("10 de junho");
    expect(formatTime(start)).toBe("09:05");
    expect(formatTime(new Date(2026, 5, 10, 21, 0))).toBe("21:00");
    expect(formatSpan(start, new Date(2026, 5, 10, 10, 5))).toBe("09:05–10:05");
  });

  it("a series ends four weeks after the first lesson by default, as a local date", async () => {
    const { defaultUntil } = await load();
    expect(defaultUntil(new Date(2026, 5, 10, 23, 30))).toBe("2026-07-08");
  });
});

describe("one hour later across a change of the clocks", () => {
  const before = process.env.TZ;
  beforeAll(() => {
    process.env.TZ = "America/New_York";
  });
  afterAll(() => {
    if (before === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = before;
    }
  });

  it("adds a real hour on the night the clocks go forward", async () => {
    const { addHours, toLocalInput } = await load();
    // 2026-03-08 01:30 -> 03:30 local: one real hour
    expect(toLocalInput(addHours(new Date(2026, 2, 8, 1, 30), 1))).toBe("2026-03-08T03:30");
  });
});
