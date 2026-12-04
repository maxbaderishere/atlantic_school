// The language switcher: a <select> with every language. Picking one keeps it and reloads the
// page, because Blockly's texts are loaded once per page. A page with work in progress keeps
// it first (beforeChange), so the switch loses nothing.

import { LOCALE_NAMES, LOCALES, saveLocale } from "./locale.js";

/**
 * Fills the select and reloads the page in the picked language.
 * @param {HTMLSelectElement} select
 * @param {import("./locale.js").Locale} current
 * @param {{ beforeChange?: () => void | Promise<void> }} [hooks]
 */
export function mountLocaleSwitcher(select, current, hooks = {}) {
  select.replaceChildren(...LOCALES.map((locale) => {
    const option = document.createElement("option");
    option.value = locale;
    option.textContent = LOCALE_NAMES[locale];
    option.selected = locale === current;
    return option;
  }));
  select.hidden = false;
  select.addEventListener("change", async () => {
    await hooks.beforeChange?.();
    saveLocale(/** @type {import("./locale.js").Locale} */ (select.value));
    location.reload();
  });
}
