// Interface texts and the language choice: every text in every language, every data-text of the
// pages known, the saved language read back.

import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { DEFAULT_LOCALE, LOCALE_NAMES, LOCALES, readLocale, saveLocale } from "../../../static/js/shared/locale.js";
import { UI_TEXT, fillIn } from "../../../static/js/shared/ui-text.js";

const STATIC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../static");

test("every language has the same interface texts, none empty", () => {
  const keys = Object.keys(UI_TEXT[DEFAULT_LOCALE]).sort();
  for (const locale of LOCALES) {
    assert.deepEqual(Object.keys(UI_TEXT[locale] ?? {}).sort(), keys, locale);
    for (const key of keys) {
      assert.ok(UI_TEXT[locale][key].trim(), `${locale}.${key} is empty`);
    }
    assert.ok(LOCALE_NAMES[locale], `no name for ${locale}`);
  }
});

test("every data-text and data-label of the pages has a text", () => {
  const pages = readdirSync(STATIC).filter((name) => name.endsWith(".html"));
  for (const page of pages) {
    const html = readFileSync(path.join(STATIC, page), "utf-8");
    for (const [, key] of html.matchAll(/data-(?:text|label)="([^"]+)"/g)) {
      assert.ok(key in UI_TEXT[DEFAULT_LOCALE], `${page}: unknown text "${key}"`);
    }
  }
});

test("the saved language is read back; anything else gives the default", () => {
  const items = new Map();
  const storage = { getItem: (key) => items.get(key) ?? null, setItem: (key, value) => items.set(key, value) };

  assert.equal(readLocale(storage), DEFAULT_LOCALE);
  saveLocale("pt-br", storage);
  assert.equal(readLocale(storage), "pt-br");
  items.set("mcide:locale", "en");
  assert.equal(readLocale(storage), DEFAULT_LOCALE);
  assert.equal(readLocale({ getItem: () => { throw new Error("blocked"); } }), DEFAULT_LOCALE);
  assert.throws(() => saveLocale("en", storage));
});

test("fillIn puts values into a text and keeps unknown keys", () => {
  assert.equal(fillIn("{a} and {b}", { a: 1 }), "1 and {b}");
});
