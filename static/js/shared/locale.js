// Languages of the school pages and the one the student picked.
// Every block, category, material and interface text has a text in each language: the contract
// tests (tests/js/) fail when one is missing. The codes are also the names of Blockly's own
// message files (msg/ru.js, msg/pt-br.js).

/** @typedef {"ru" | "pt-br"} Locale */

/** @type {readonly Locale[]} */
export const LOCALES = Object.freeze(["ru", "pt-br"]);

/** @type {Locale} */
export const DEFAULT_LOCALE = "ru";

/** @type {Readonly<Record<Locale, string>>} Each language by its own name, for the switcher. */
export const LOCALE_NAMES = Object.freeze({ ru: "Русский", "pt-br": "Português" });

/** The choice is kept in the browser, for every page of the site. */
const STORAGE_KEY = "mcide:locale";

/**
 * The language the student picked, or the default one.
 * @param {Pick<Storage, "getItem"> | undefined} [storage] localStorage by default.
 * @returns {Locale}
 */
export function readLocale(storage = globalThis.localStorage) {
  try {
    const saved = storage?.getItem(STORAGE_KEY);
    return LOCALES.includes(saved) ? saved : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE; // storage blocked by the browser
  }
}

/**
 * Keeps the student's language for the next pages.
 * @param {Locale} locale
 * @param {Pick<Storage, "setItem"> | undefined} [storage] localStorage by default.
 */
export function saveLocale(locale, storage = globalThis.localStorage) {
  if (!LOCALES.includes(locale)) {
    throw new Error(`Unknown locale: ${locale}`);
  }
  storage?.setItem(STORAGE_KEY, locale);
}
