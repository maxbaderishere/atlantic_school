// The history of the balance in words, with what was left after each change.
import type { Balance, LedgerEntry, LessonKind } from "../../core/account.ts";
import type { Locale } from "../../core/shared/locale.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import type { UiText } from "../../core/shared/ui-text.ts";
import { leftText } from "./balance-text.ts";
import type { HistoryRow } from "./views/contract.ts";

const MINUS = "\u2212";

/** A number with a true minus sign. */
function signed(value: number): string {
  return value < 0 ? `${MINUS}${-value}` : String(value);
}

/**
 * @param balance The balance now, asked together with the newest rows.
 * @param entries The history from the newest row back, without gaps.
 * @param locale
 * @param text
 * @returns The same rows, the newest first.
 */
export function historyRows(
  balance: Balance,
  entries: readonly LedgerEntry[],
  locale: Locale,
  text: UiText,
): HistoryRow[] {
  const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" });
  const date = (moment: string): string => day.format(new Date(moment));
  const rules = new Intl.PluralRules(locale);
  // A debt is shown as a number here, with its sign: the block of the balance names it in words
  const remainder = (count: number): string =>
    count < 0 ? fillIn(text.balanceLeftMany, { count: signed(count) }) : leftText(count, rules, text);
  const both = balance.group.used && balance.individual.used;
  const kinds: Record<LessonKind, string> = { group: text.historyGroup, individual: text.historyIndividual };
  // Walking back in time: what was left after a row is what is left now without the later rows
  const left: Record<LessonKind, number> = {
    group: balance.group.left,
    individual: balance.individual.left,
  };

  const title = (entry: LedgerEntry): string => {
    switch (entry.kind) {
      case "purchase":
        return text.historyPurchase;
      case "manual":
        return text.historyManual;
      case "refund":
        return text.historyRefund;
      case "lesson":
      case "lesson_return": {
        const template = entry.kind === "lesson" ? text.historyLesson : text.historyLessonReturn;
        return fillIn(template, { date: date(entry.lesson_starts_at ?? entry.created_at) });
      }
    }
  };

  return entries.map((entry) => {
    const after = left[entry.lesson_kind];
    left[entry.lesson_kind] = after - entry.amount;
    return {
      id: entry.id,
      date: date(entry.created_at),
      title: title(entry),
      note: [entry.comment, both ? kinds[entry.lesson_kind] : ""].filter(Boolean).join(" · "),
      amount: entry.amount > 0 ? `+${entry.amount}` : signed(entry.amount),
      isCredit: entry.amount > 0,
      after: remainder(after),
    };
  });
}
