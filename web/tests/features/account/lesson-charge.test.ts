import { describe, expect, it } from "vitest";

import type { LedgerEntry, MyLesson } from "../../../src/core/account.ts";
import { lessonCharge } from "../../../src/features/account/lesson-charge.ts";

const START = "2026-12-10T18:00:00Z";

const lesson: MyLesson = {
  id: 1,
  group: "Alpha",
  teacher: { name: null, mc_nick: "Annie" },
  starts_at: START,
  ends_at: "2026-12-10T19:00:00Z",
  status: "conducted",
  feedback: "",
};

function entry(id: number, kind: LedgerEntry["kind"], startsAt: string | null = START): LedgerEntry {
  return {
    id,
    lesson_kind: "group",
    amount: kind === "lesson" ? -1 : 1,
    kind,
    lesson_starts_at: startsAt,
    comment: "",
    created_at: START,
  };
}

describe("lessonCharge", () => {
  it("says charged, given back and charged again by the last row", () => {
    expect(lessonCharge(lesson, [entry(1, "lesson")])).toBe("charged");
    expect(lessonCharge(lesson, [entry(2, "lesson_return"), entry(1, "lesson")])).toBe("returned");
    expect(lessonCharge(lesson, [entry(3, "lesson"), entry(2, "lesson_return"), entry(1, "lesson")])).toBe(
      "charged",
    );
  });

  it("compares moments, not the way they are written", () => {
    expect(lessonCharge(lesson, [entry(1, "lesson", "2026-12-10T15:00:00.000-03:00")])).toBe("charged");
    expect(lessonCharge(lesson, [entry(1, "lesson", "2026-12-10T18:00:00+00:00")])).toBe("charged");
  });

  // F11
  it.fails("marks only a conducted lesson: a cancelled one can share its time with another", () => {
    for (const status of ["cancelled", "planned"] as const) {
      expect(lessonCharge({ ...lesson, status }, [entry(1, "lesson")])).toBeUndefined();
    }
  });

  it("says nothing without a row of this lesson", () => {
    expect(lessonCharge(lesson, [])).toBeUndefined();
    expect(
      lessonCharge(lesson, [entry(1, "purchase", null), entry(2, "lesson", "2026-12-11T18:00:00Z")]),
    ).toBeUndefined();
  });
});
