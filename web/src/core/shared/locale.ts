// Languages of the school pages and the one the student picked.
// Every block, category, material and interface text has a text in each language: the contract
// tests fail when one is missing. The codes are also the names of Blockly's own
// message files (msg/ru.js, msg/pt-br.js).

export const LOCALES = Object.freeze(["ru", "pt-br"] as const);

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "ru";

/** Each language by its own name, for the switcher. */
export const LOCALE_NAMES: Readonly<Record<Locale, string>> = Object.freeze({
  ru: "Русский",
  "pt-br": "Português",
});

/** The choice is kept in the browser, for every page of the site. */
const STORAGE_KEY = "mcide:locale";

function isLocale(value: unknown): value is Locale {
  return (LOCALES as readonly unknown[]).includes(value);
}

/**
 * The language the student picked, or null when they have not picked one.
 * @param storage localStorage by default.
 */
export function savedLocale(storage?: Pick<Storage, "getItem">): Locale | null {
  try {
    // Read lazily: a blocked localStorage throws from the getter itself.
    const saved = (storage ?? globalThis.localStorage)?.getItem(STORAGE_KEY);
    return isLocale(saved) ? saved : null;
  } catch {
    return null; // storage blocked by the browser
  }
}

/**
 * The language the student picked, or the default one.
 * @param storage localStorage by default.
 */
export function readLocale(storage?: Pick<Storage, "getItem">): Locale {
  return savedLocale(storage) ?? DEFAULT_LOCALE;
}

/**
 * Keeps the student's language for the next pages.
 * @param storage localStorage by default.
 */
export function saveLocale(locale: Locale, storage?: Pick<Storage, "setItem">): void {
  if (!isLocale(locale)) {
    throw new Error(`Unknown locale: ${String(locale)}`);
  }
  try {
    (storage ?? globalThis.localStorage)?.setItem(STORAGE_KEY, locale);
  } catch {
    // storage blocked by the browser: the choice is just not kept
  }
}
