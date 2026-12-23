import { describe, expect, it } from "vitest";

import type { Balance, LedgerEntry } from "../../../src/core/account.ts";
import { uiText } from "../../../src/core/shared/ui-text.ts";
import { historyRows } from "../../../src/features/account/history-rows.ts";

function balance(group: number, individual?: number): Balance {
  const of = (left: number | undefined) => ({ left: left ?? 0, low: false, used: left !== undefined });
  return { tracked: true, group: of(group), individual: of(individual) };
}

function entry(
  id: number,
  kind: LedgerEntry["kind"],
  amount: number,
  lessonKind: LedgerEntry["lesson_kind"] = "group",
): LedgerEntry {
  const lesson = kind === "lesson" || kind === "lesson_return";
  return {
    id,
    lesson_kind: lessonKind,
    amount,
    kind,
    lesson_starts_at: lesson ? "2026-12-05T12:00:00Z" : null,
    comment: "",
    created_at: "2026-12-07T12:00:00Z",
  };
}

const rows = (now: Balance, entries: LedgerEntry[]) => historyRows(now, entries, "ru", uiText("ru"));

describe("historyRows", () => {
  it("counts what was left for each kind on its own, and names the kind when both are used", () => {
    const shown = rows(balance(7, 3), [
      entry(4, "lesson", -1, "individual"),
      entry(3, "lesson", -1),
      entry(2, "purchase", 4, "individual"),
      entry(1, "purchase", 8),
    ]);
    expect(shown.map((row) => row.after)).toEqual(["осталось 3", "осталось 7", "осталось 4", "осталось 8"]);
    expect(shown.map((row) => row.amount)).toEqual(["\u22121", "\u22121", "+4", "+8"]);
    expect(shown[0]!.note).toBe("индивидуальные уроки");
    expect(shown[1]!.note).toBe("групповые уроки");
    expect(shown[0]!.title).toBe("Урок 5 декабря");
    expect(shown[0]!.date).toBe("7 декабря");
  });

  // F11
  it.fails("speaks of one lesson left as the balance does", () => {
    expect(rows(balance(1), [entry(1, "purchase", 1)])[0]!.after).toBe("остался 1");
    const [shown] = historyRows(balance(1), [entry(1, "purchase", 1)], "pt-br", uiText("pt-br"));
    expect(shown!.after).toBe("resta 1");
  });

  it("shows a debt with a minus", () => {
    const shown = rows(balance(-1), [entry(2, "lesson", -1), entry(1, "lesson", -1)]);
    expect(shown.map((row) => row.after)).toEqual(["осталось \u22121", "осталось 0"]);
    expect(shown[0]!.note).toBe("");
  });

  it("names a lesson given back and a refund", () => {
    const shown = rows(balance(0), [entry(3, "refund", -8), entry(2, "lesson_return", 1)]);
    expect(shown.map((row) => row.title)).toEqual(["Возврат денег", "Возврат урока 5 декабря"]);
    expect(shown.map((row) => row.isCredit)).toEqual([false, true]);
    expect(shown[1]!.after).toBe("осталось 8");
  });
});
