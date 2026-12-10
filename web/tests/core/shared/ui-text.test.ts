// Interface texts and the language choice: every text in every language, the saved language read
// back.

import assert from "node:assert/strict";
import { onTestFinished, test } from "vitest";

import {
  DEFAULT_LOCALE,
  LOCALE_NAMES,
  LOCALES,
  readLocale,
  saveLocale,
  type Locale,
} from "../../../src/core/shared/locale.ts";
import { UI_TEXT, fillIn, type UiText } from "../../../src/core/shared/ui-text.ts";

test("every language has the same interface texts, none empty", () => {
  const keys = Object.keys(UI_TEXT[DEFAULT_LOCALE]).sort() as (keyof UiText)[];
  for (const locale of LOCALES) {
    assert.deepEqual(Object.keys(UI_TEXT[locale] ?? {}).sort(), keys, locale);
    for (const key of keys) {
      assert.ok(UI_TEXT[locale][key].trim(), `${locale}.${key} is empty`);
    }
    assert.ok(LOCALE_NAMES[locale], `no name for ${locale}`);
  }
});

test("the saved language is read back; anything else gives the default", () => {
  const items = new Map<string, string>();
  const storage = {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };

  assert.equal(readLocale(storage), DEFAULT_LOCALE);
  saveLocale("pt-br", storage);
  assert.equal(readLocale(storage), "pt-br");
  items.set("mcide:locale", "en");
  assert.equal(readLocale(storage), DEFAULT_LOCALE);
  assert.equal(
    readLocale({
      getItem: () => {
        throw new Error("blocked");
      },
    }),
    DEFAULT_LOCALE,
  );
  assert.throws(() => saveLocale("en" as Locale, storage));
});

test("fillIn puts values into a text and keeps unknown keys", () => {
  assert.equal(fillIn("{a} and {b}", { a: 1 }), "1 and {b}");
});

/** Makes `globalThis.localStorage` throw, as a browser that blocks storage does. */
function blockLocalStorage(): void {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      throw new DOMException("blocked", "SecurityError");
    },
  });
  onTestFinished(() => {
    if (descriptor) Object.defineProperty(globalThis, "localStorage", descriptor);
    else delete (globalThis as { localStorage?: unknown }).localStorage;
  });
}

test("a blocked localStorage gives the default language and keeps nothing", () => {
  blockLocalStorage();
  assert.equal(readLocale(), DEFAULT_LOCALE);
  assert.doesNotThrow(() => saveLocale("pt-br"));
});
