// Packages and payments in words: money, the name of a package, the status and the refusals.
import type { Payment, PaymentMethod, ShopPackage } from "../../core/account.ts";
import type { Locale } from "../../core/shared/locale.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import type { UiText } from "../../core/shared/ui-text.ts";

/**
 * Whole cents as money, written the Brazilian way in every language: the prices are local ones.
 * The number is written out as a decimal text: money is never a float here.
 */
export function formatMoney(cents: number, currency: string): string {
  const amount = `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(
    amount as Intl.StringNumericLiteral,
  );
}

/** "10 уроков", "Курс McConstructor, 24 урока" or "Курс Python, 36 уроков". */
export function packageName(
  { lessons, label }: Pick<ShopPackage, "lessons" | "label">,
  locale: Locale,
  text: UiText,
): string {
  const form = new Intl.PluralRules(locale).select(lessons);
  const template =
    form === "one" ? text.shopLessonsOne : form === "few" ? text.shopLessonsFew : text.shopLessonsMany;
  const counted = fillIn(template, { count: lessons });
  switch (label) {
    case "full_course":
      return fillIn(text.shopFullCourse, { lessons: counted });
    case "python_course":
      return fillIn(text.shopPythonCourse, { lessons: counted });
    case "lessons":
      return counted;
  }
}

/** The same with the kind of lessons, for where nothing around says it. */
export function fullPackageName(
  bought: Pick<ShopPackage, "lesson_kind" | "lessons" | "label">,
  locale: Locale,
  text: UiText,
): string {
  const kind = bought.lesson_kind === "group" ? text.shopGroup : text.shopIndividual;
  return `${kind}: ${packageName(bought, locale, text)}`;
}

export function statusText(status: Payment["status"], text: UiText): string {
  return {
    pending: text.payPending,
    paid: text.payPaid,
    failed: text.payFailed,
    expired: text.payExpired,
    cancelled: text.payCancelled,
    refunded: text.payRefunded,
    charged_back: text.payChargedBack,
  }[status];
}

export function methodName(method: PaymentMethod, text: UiText): string {
  return { pix: text.payPix, card: text.payCard, paypal: text.payPaypal }[method];
}

/** Why a payment was not started, by `data.code` of the refusal. */
export function refusalText(code: string | null, text: UiText): string {
  switch (code) {
    case "too_many_payments":
      return text.payTooMany;
    case "payments_unavailable":
      return text.payUnavailable;
    case "package_not_found":
      return text.payPackageGone;
    case "payment_key_reused":
      return text.payKeyReused;
    case "invalid":
      return text.payEmailInvalid;
    default:
      return text.payRefused;
  }
}
