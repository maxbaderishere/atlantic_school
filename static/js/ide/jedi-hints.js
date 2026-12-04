// Jedi's answers (pylib/mcide_hints.py, through the language worker) as the IDE hints' own types
// (completion.js): plain functions, no Monaco, so the tests run them in Node.
// Names the static layer has texts for (mc, common builtins) keep those texts in the student's
// language; the rest show Jedi's English docstrings, asked for one item at a time (describe).

import { ORDER, knownDoc } from "./completion.js";

/** @typedef {import("../shared/locale.js").Locale} Locale */
/** @typedef {import("./completion.js").Suggestion} Suggestion */
/** @typedef {import("./completion.js").SignatureHint} SignatureHint */

/**
 * @typedef {object} JediCompletion One item of Hints.complete.
 * @property {string} name
 * @property {string} type Jedi's: function, class, module, instance, statement, param, keyword, property, path.
 * @property {string | null} full_name
 * @property {string | null} module Module the name is defined in; "builtins" for Python's own.
 */

/** Jedi's types -> the kinds of Suggestion. */
const KINDS = Object.freeze({
  function: "function",
  class: "class",
  module: "module",
  instance: "variable",
  statement: "variable",
  param: "variable",
  property: "field",
  keyword: "keyword",
  path: "value",
});

/**
 * The menu from Jedi's completions after a dot, `import` or `from` (and not for the mc tree,
 * which the static layer knows).
 * @param {JediCompletion[]} items
 * @param {Locale} locale
 * @returns {Suggestion[]} Items without texts carry `describe: true`: ask Jedi when shown.
 */
export function fromJedi(items, locale) {
  return items.map((item) => toSuggestion(item, locale, item.name.startsWith("_") ? ORDER.rest : ORDER.mc));
}

/**
 * The menu on a bare word: the static one (mc names the file imported, snippets, keywords, common
 * builtins) with Jedi's names instead of the plain words of the files. Jedi knows which names are in
 * scope here and what they are; the builtins the static layer does not describe go last.
 * @param {Suggestion[]} staticItems suggest() without the files' words.
 * @param {JediCompletion[]} jediItems
 * @param {Locale} locale
 * @returns {Suggestion[]}
 */
export function mergeNames(staticItems, jediItems, locale) {
  const known = new Set(staticItems.filter((item) => !item.isSnippet).map((item) => item.label));
  const merged = [...staticItems];
  for (const item of jediItems) {
    if (known.has(item.name) || item.type === "keyword") {
      continue;
    }
    known.add(item.name);
    merged.push(toSuggestion(item, locale, item.module === "builtins" ? ORDER.rest : ORDER.word));
  }
  return merged;
}

/**
 * @param {JediCompletion} item
 * @param {Locale} locale
 * @param {string} sortText
 * @returns {Suggestion}
 */
function toSuggestion(item, locale, sortText) {
  const texts = knownDoc(item.full_name, locale);
  return {
    label: item.name,
    kind: KINDS[item.type] ?? "variable",
    sortText,
    ...(texts ?? { describe: true }),
  };
}

/**
 * Jedi's signature (Hints.signatures) as the IDE's.
 * @param {{ label: string, params: [number, number][], active: number, doc: string, full_name: string | null }} signature
 * @param {Locale} locale
 * @returns {SignatureHint}
 */
export function signatureFromJedi(signature, locale) {
  const texts = knownDoc(signature.full_name, locale);
  return {
    label: signature.label,
    documentation: texts?.documentation ?? (signature.doc || undefined),
    params: signature.params.map((range) => ({ label: range })),
    activeParam: Math.max(signature.active, 0),
  };
}

/**
 * The hover text of what Jedi found under the cursor (Hints.hover).
 * @param {{ name: string, type: string, full_name: string | null, signature: string | null, doc: string } | null} found
 * @param {Locale} locale
 * @returns {string | null} Markdown; null when there is nothing worth showing.
 */
export function hoverFromJedi(found, locale) {
  if (!found) {
    return null;
  }
  const texts = knownDoc(found.full_name, locale);
  if (texts) {
    return "```python\n" + texts.detail + "\n```\n\n" + texts.documentation;
  }
  if (!found.signature && !found.doc) {
    return null;
  }
  return ["```python\n" + (found.signature ?? found.name) + "\n```", found.doc].filter(Boolean).join("\n\n");
}

/**
 * Texts for a menu item asked for when it is shown (Hints.describe).
 * @param {{ signature: string | null, doc: string } | null} described
 * @returns {{ detail?: string, documentation?: string }}
 */
export function describedTexts(described) {
  if (!described) {
    return {};
  }
  return {
    ...(described.signature ? { detail: described.signature } : {}),
    ...(described.doc ? { documentation: described.doc } : {}),
  };
}
