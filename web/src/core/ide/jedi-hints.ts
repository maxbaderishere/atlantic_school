// Jedi's answers (pylib/mcide_hints.py, through the language worker) as the IDE hints' own types
// (completion.ts): plain functions, no Monaco, so the tests run them in Node.
// Names the static layer has texts for (mc, common builtins) keep those texts in the student's
// language; the rest show Jedi's English docstrings, asked for one item at a time (describe).

import { ORDER, knownDoc } from "./completion.ts";
import type { SignatureHint, Suggestion } from "./completion.ts";
import type { Locale } from "../shared/locale.ts";

/** One item of Hints.complete. */
export interface JediCompletion {
  name: string;
  /** Jedi's: function, class, module, instance, statement, param, keyword, property, path. */
  type: string;
  full_name: string | null;
  /** Module the name is defined in; "builtins" for Python's own. */
  module: string | null;
}

/** Hints.signatures. */
export interface JediSignature {
  label: string;
  params: [number, number][];
  active: number;
  doc: string;
  full_name: string | null;
}

/** Hints.hover. */
export interface JediHover {
  name: string;
  type: string;
  full_name: string | null;
  signature: string | null;
  doc: string;
}

/** Hints.describe. */
export interface JediDescribed {
  signature: string | null;
  doc: string;
}

/** A menu item; `describe` marks one without texts: ask Jedi when shown. */
export type JediSuggestion = Suggestion & { describe?: boolean };

/** Jedi's types -> the kinds of Suggestion. */
const KINDS: Readonly<Record<string, Suggestion["kind"]>> = Object.freeze({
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
 * @returns Items without texts carry `describe: true`: ask Jedi when shown.
 */
export function fromJedi(items: JediCompletion[], locale: Locale): JediSuggestion[] {
  return items.map((item) => toSuggestion(item, locale, item.name.startsWith("_") ? ORDER.rest : ORDER.mc));
}

/**
 * The menu on a bare word: the static one (mc names the file imported, snippets, keywords, common
 * builtins) with Jedi's names instead of the plain words of the files. Jedi knows which names are in
 * scope here and what they are; the builtins the static layer does not describe go last.
 * @param staticItems suggest() without the files' words.
 */
export function mergeNames(
  staticItems: Suggestion[],
  jediItems: JediCompletion[],
  locale: Locale,
): JediSuggestion[] {
  const known = new Set(staticItems.filter((item) => !item.isSnippet).map((item) => item.label));
  const merged: JediSuggestion[] = [...staticItems];
  for (const item of jediItems) {
    if (known.has(item.name) || item.type === "keyword") {
      continue;
    }
    known.add(item.name);
    merged.push(toSuggestion(item, locale, item.module === "builtins" ? ORDER.rest : ORDER.word));
  }
  return merged;
}

function toSuggestion(item: JediCompletion, locale: Locale, sortText: string): JediSuggestion {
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
 */
export function signatureFromJedi(signature: JediSignature, locale: Locale): SignatureHint {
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
 * @returns Markdown; null when there is nothing worth showing.
 */
export function hoverFromJedi(found: JediHover | null, locale: Locale): string | null {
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
 */
export function describedTexts(described: JediDescribed | null): {
  detail?: string;
  documentation?: string;
} {
  if (!described) {
    return {};
  }
  return {
    ...(described.signature ? { detail: described.signature } : {}),
    ...(described.doc ? { documentation: described.doc } : {}),
  };
}
