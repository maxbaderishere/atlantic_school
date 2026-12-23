// The balance in words, the same in the account and in the admin's dialog.
import type { Balance, LessonKind } from "../../core/account.ts";
import type { Locale } from "../../core/shared/locale.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import type { UiText } from "../../core/shared/ui-text.ts";
import type { BalanceLine } from "./views/contract.ts";

const KINDS: readonly LessonKind[] = ["group", "individual"];

/** "осталось 5" or "остался 1": how many lessons there are, when it is not a debt. */
export function leftText(left: number, rules: Intl.PluralRules, text: UiText): string {
  // pt-br puts 0 into "one", but only 1 is said in the singular ("restam 0", "resta 1")
  const one = left !== 0 && rules.select(left) === "one";
  return fillIn(one ? text.balanceLeftOne : text.balanceLeftMany, { count: left });
}

/** "осталось 5", or the debt: "2 урока пока не оплачены". */
function rest(left: number, rules: Intl.PluralRules, text: UiText): string {
  if (left >= 0) {
    return leftText(left, rules, text);
  }
  const count = -left;
  const form = rules.select(count);
  const template =
    form === "one" ? text.balanceDebtOne : form === "few" ? text.balanceDebtFew : text.balanceDebtMany;
  return fillIn(template, { count });
}

/**
 * @param balance The balance of a student.
 * @returns A line for each kind that has entries; none for a balance that is not counted.
 */
export function balanceLines(balance: Balance, locale: Locale, text: UiText): BalanceLine[] {
  const rules = new Intl.PluralRules(locale);
  return KINDS.filter((kind) => balance[kind].used).map((kind) => {
    const { left, low } = balance[kind];
    return {
      kind,
      text: fillIn(kind === "group" ? text.balanceGroup : text.balanceIndividual, {
        rest: rest(left, rules, text),
      }),
      few: low && left >= 0,
    };
  });
}
