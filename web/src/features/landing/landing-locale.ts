// The language picked on either page takes precedence over the browser's languages.
import { DEFAULT_LOCALE, LOCALES, savedLocale } from "../../core/shared/locale.ts";
import type { Locale } from "../../core/shared/locale.ts";

export function landingLocale(): Locale {
  const saved = savedLocale();
  if (saved) return saved;
  for (const language of navigator.languages) {
    const base = language.toLowerCase().split("-")[0];
    const match = LOCALES.find((locale) => locale.split("-")[0] === base);
    if (match) return match;
  }
  return DEFAULT_LOCALE;
}
