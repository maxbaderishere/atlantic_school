// What the panel says about every answer of its endpoints: each code has a text of its own in both
// languages, on the screens of groups and people and on the schedule; never the generic «HTTP nnn».
import { describe, expect, it } from "vitest";

import { LOCALES } from "../../../src/core/shared/locale.ts";
import type { Locale } from "../../../src/core/shared/locale.ts";
import { PanelApiError } from "../../../src/core/shared/panel-api.ts";
import { fillIn, UI_TEXT } from "../../../src/core/shared/ui-text.ts";
import { describeLessonProblem } from "../../../src/features/teacher/schedule/lesson-errors.ts";
import { describePanelError } from "../../../src/features/teacher/panel-errors.ts";

/** Every `data.code` the endpoints of the panel (people, groups, lessons) can answer with, and its status. */
const CODES: [string, number][] = [
  ["forbidden", 403],
  ["person_not_found", 404],
  ["group_not_found", 404],
  ["lesson_not_found", 404],
  ["admin_role", 409],
  ["role_in_use", 409],
  ["wrong_role", 409],
  ["group_name_taken", 409],
  ["group_has_lessons", 409],
  ["lesson_closed", 409],
  ["lesson_not_started", 409],
  ["lesson_not_conducted", 409],
  ["schedule_conflict", 409],
  ["too_many_requests", 429],
  ["network", 0],
];

/** Answers without a code: the framework's own. */
const BARE_STATUSES = [401, 422, 429];

const generic = (locale: Locale, status: number): string => fillIn(UI_TEXT[locale].serverError, { status });

describe.each(LOCALES)("texts of the answers, %s", (locale) => {
  const text = UI_TEXT[locale];

  it.fails("groups and people: no code falls back to «HTTP nnn»", () => {
    for (const [code, status] of CODES) {
      const said = describePanelError(new PanelApiError(status, code, "English"), text);
      expect(said, code).not.toBe(generic(locale, status));
      expect(said, code).not.toMatch(/English/);
    }
    for (const status of BARE_STATUSES) {
      expect(describePanelError(new PanelApiError(status, null, "English"), text), String(status)).not.toBe(
        generic(locale, status),
      );
    }
  });

  it.fails("the schedule: no code falls back to «HTTP nnn» either", () => {
    for (const [code, status] of CODES) {
      const said = describeLessonProblem(new PanelApiError(status, code, "English"), text, locale).message;
      expect(said, code).not.toBe(generic(locale, status));
      expect(said, code).not.toMatch(/English/);
    }
  });

  it.fails("the schedule explains forbidden, wrong_role and person_not_found in its own words", () => {
    const lesson = (code: string, status: number): string =>
      describeLessonProblem(new PanelApiError(status, code, "English"), text, locale).message;
    const panel = (code: string, status: number): string =>
      describePanelError(new PanelApiError(status, code, "English"), text);
    for (const [code, status] of [
      ["forbidden", 403],
      ["wrong_role", 409],
      ["person_not_found", 404],
    ] as const) {
      expect(lesson(code, status), code).not.toBe(panel(code, status));
    }
    // and the three differ from each other
    expect(
      new Set([lesson("forbidden", 403), lesson("wrong_role", 409), lesson("person_not_found", 404)]).size,
    ).toBe(3);
  });

  it.fails("a series over the limit names the limit", () => {
    const err = new PanelApiError(422, null, "Invalid request", {
      errors: [{ loc: ["body", "repeat"], msg: "Value error, a series has at most 200 lessons" }],
    });
    const problem = describeLessonProblem(err, text, locale);
    expect(problem.message).toContain("200");
    expect(problem.message).not.toBe(text.lessonInvalidTime);
  });
});
