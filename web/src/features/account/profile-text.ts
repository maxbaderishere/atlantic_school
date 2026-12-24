// The date of birth in words.
import type { Locale } from "../../core/shared/locale.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import type { UiText } from "../../core/shared/ui-text.ts";

const AGE_TEXTS: Partial<Record<Intl.LDMLPluralRule, "ageOne" | "ageFew">> = { one: "ageOne", few: "ageFew" };

/** Full years on the day of `now`. */
export function ageOn(birthDate: string, now: Date): number {
  const [year, month, day] = birthDate.split("-").map(Number) as [number, number, number];
  const isBeforeBirthday =
    now.getMonth() + 1 < month || (now.getMonth() + 1 === month && now.getDate() < day);
  return now.getFullYear() - year - (isBeforeBirthday ? 1 : 0);
}

/**
 * The date with the age: "14 марта 2015, 11 лет".
 * @param birthDate YYYY-MM-DD.
 */
export function birthDateText(birthDate: string, now: Date, locale: Locale, text: UiText): string {
  const [year, month, day] = birthDate.split("-").map(Number) as [number, number, number];
  const date = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" })
    .format(new Date(year, month - 1, day))
    // Russian ends the year with "г."
    .replace(/\s*г\.$/, "");
  const age = Math.max(0, ageOn(birthDate, now));
  const words = text[AGE_TEXTS[new Intl.PluralRules(locale).select(age)] ?? "ageMany"];
  return `${date}, ${fillIn(words, { age })}`;
}
