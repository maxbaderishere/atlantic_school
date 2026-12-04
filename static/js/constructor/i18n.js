// Languages of McConstructor. Every block, category and material has its texts in each of them:
// the contract test (tests/js/constructor/contract.test.js) fails when one is missing.
// The codes are also the names of Blockly's own message files (msg/ru.js, msg/pt-br.js).

/** @typedef {"ru" | "pt-br"} Locale */

/** @type {readonly Locale[]} */
export const LOCALES = Object.freeze(["ru", "pt-br"]);

/** @type {Locale} */
export const DEFAULT_LOCALE = "ru";
