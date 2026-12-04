// What the IDE hints offer at a place in the code: plain functions over text, no Monaco, so the
// tests run them in Node. ide/hints.js turns their answers into Monaco's.
//
// This is the static layer (docs/PLAN_ide_hints.md, phase 1): it knows the mc module (mc-api.js),
// common builtins, keywords, snippets and the words of the student's files. It does not know
// types: what follows "pos." for a variable comes from Jedi (phase 2).

import { BUILTIN_DOCS, BUILTIN_SIGNATURES, KEYWORDS, MC_DOCS, SNIPPETS, SNIPPET_DOCS } from "./mc-docs.js";
import { MC_CLASSES, MC_FUNCTIONS } from "./mc-api.js";

/** @typedef {import("../shared/locale.js").Locale} Locale */
/** @typedef {import("./mc-api.js").McParam} McParam */

/**
 * @typedef {object} CallFrame An open call around the cursor.
 * @property {string} name Called name, such as "place".
 * @property {string | null} object What it is called on: "mc" in mc.place(; null for a bare name.
 * @property {number} argIndex Position of the argument being typed, from 0.
 * @property {string | null} keyword Name of the keyword argument being typed (mode=...), if any.
 */

/**
 * @typedef {object} CodeContext What the cursor is in.
 * @property {"name" | "member" | "string" | "comment"} kind
 * @property {string} prefix Typed part of the word or, in a string, of the text.
 * @property {string | null} object For "member": the name before the dot, such as "mc"; null when
 *   a call, an index or a string is (get_player_pos().), whose type only Jedi knows.
 * @property {CallFrame | null} call The innermost open call, if the cursor is in its brackets.
 */

/**
 * @typedef {object} Suggestion
 * @property {string} label
 * @property {"function" | "class" | "field" | "method" | "variable" | "keyword" | "snippet" | "value"} kind
 * @property {string} [detail] Shown next to the label: a signature or the snippet's purpose.
 * @property {string} [documentation] Markdown.
 * @property {string} [insertText] When it differs from the label.
 * @property {boolean} [isSnippet] insertText is in snippet syntax ($1, ${1:text}).
 * @property {string} sortText Order in the menu: mc first, then the student's words, then Python.
 */

/**
 * @typedef {object} SignatureHint
 * @property {string} label Whole signature, such as "place(x, y, z, block, mode=None, world=None)".
 * @property {string} [documentation]
 * @property {{ label: [number, number], documentation?: string }[]} params Where each argument is in
 *   `label`, as [start, end): a name may also occur earlier, "y" in "spawn_entity(x, y".
 * @property {number} activeParam
 */

const IDENT = /[\p{L}_][\p{L}\p{N}_]*/u;
const IDENT_AT = /[\p{L}_][\p{L}\p{N}_]*/uy;
const IDENT_START = /[\p{L}_]/u;
const TRAILING_WORD = /[\p{L}_][\p{L}\p{N}_]*$|$/u;
const MEMBER = /([\p{L}_][\p{L}\p{N}_]*(?:\.[\p{L}_][\p{L}\p{N}_]*)*)\s*\.\s*([\p{L}_][\p{L}\p{N}_]*)?$/u;
/** A dot after a call, an index or a string: "get_player_pos().", "names[0].", '"a".' */
const AFTER_DOT = /[)\]}"'\p{L}\p{N}_]\s*\.\s*([\p{L}_][\p{L}\p{N}_]*)?$/u;
const STRING_PREFIXES = /^[rRbBuUfF]{0,2}$/;

/** Menu order: lower sorts first. */
const ORDER = Object.freeze({ mc: "0", word: "1", snippet: "2", builtin: "3", keyword: "4" });

const FUNCTIONS = new Map(MC_FUNCTIONS.map((fn) => [fn.name, fn]));
const CLASSES = new Map(MC_CLASSES.map((cls) => [cls.name, cls]));

/**
 * Reads the code before the cursor: in a comment, in a string, after a dot, in a call's brackets.
 * One pass from the start, so strings and comments are never taken for code.
 * @param {string} before Text of the file up to the cursor.
 * @returns {CodeContext}
 */
export function analyze(before) {
  /** @type {{ call: CallFrame | null }[]} */
  const stack = [];
  /** Last identifier and the dotted name it ends, while nothing else came after it. */
  let lastName = null;
  let lastObject = null;
  let afterDot = false;
  let i = 0;
  while (i < before.length) {
    const ch = before[i];
    if (ch === "#") {
      const end = before.indexOf("\n", i);
      if (end === -1) {
        return { kind: "comment", prefix: "", object: null, call: top(stack) };
      }
      i = end;
      continue;
    }
    if (ch === "'" || ch === '"') {
      const quote = before.startsWith(ch.repeat(3), i) ? ch.repeat(3) : ch;
      const end = closeOfString(before, i + quote.length, quote);
      if (end === -1) {
        return { kind: "string", prefix: before.slice(i + quote.length), object: null, call: top(stack) };
      }
      i = end;
      lastName = null;
      continue;
    }
    if (IDENT_START.test(ch)) {
      IDENT_AT.lastIndex = i;
      const word = IDENT_AT.exec(before)[0];
      const next = before[i + word.length];
      if ((next === "'" || next === '"') && STRING_PREFIXES.test(word)) {
        i += word.length; // f"...", r'...': the string is read on the next turn
        continue;
      }
      const dotted = afterDot && lastName !== null;
      afterDot = false;
      lastObject = dotted ? (lastObject ? `${lastObject}.${lastName}` : lastName) : null;
      lastName = word;
      i += word.length;
      continue;
    }
    if (ch === "(" || ch === "[" || ch === "{") {
      const isCall = ch === "(" && lastName !== null && !KEYWORDS.includes(lastName);
      stack.push({ call: isCall ? { name: lastName, object: lastObject, argIndex: 0, keyword: null } : null });
    } else if (ch === ")" || ch === "]" || ch === "}") {
      stack.pop();
    } else if (ch === "," && stack.length) {
      const frame = stack.at(-1).call;
      if (frame) {
        frame.argIndex += 1;
        frame.keyword = null;
      }
    } else if (ch === "=" && stack.length && before[i + 1] !== "=" && !"=!<>".includes(before[i - 1])) {
      const frame = stack.at(-1).call;
      if (frame && lastName && lastObject === null) {
        frame.keyword = lastName;
      }
    }
    if (ch === ".") {
      afterDot = true;
    } else if (!/\s/.test(ch)) {
      lastName = null;
      lastObject = null;
      afterDot = false;
    }
    i += 1;
  }

  const line = lastLine(before);
  const member = MEMBER.exec(line);
  if (member) {
    return { kind: "member", prefix: member[2] ?? "", object: member[1], call: top(stack) };
  }
  const afterValue = AFTER_DOT.exec(line);
  if (afterValue) {
    return { kind: "member", prefix: afterValue[1] ?? "", object: null, call: top(stack) };
  }
  return { kind: "name", prefix: TRAILING_WORD.exec(line)[0], object: null, call: top(stack) };
}

/** @param {string} text @returns {string} Its last line: dots and words never span lines here. */
function lastLine(text) {
  return text.slice(text.lastIndexOf("\n") + 1);
}

/**
 * @param {{ call: CallFrame | null }[]} stack
 * @returns {CallFrame | null} The innermost bracket, if it is a call.
 */
function top(stack) {
  return stack.length ? stack.at(-1).call : null;
}

/**
 * @param {string} text
 * @param {number} from Index just after the opening quote.
 * @param {string} quote ' " ''' or """.
 * @returns {number} Index just after the closing quote; -1 when the string is still open.
 */
function closeOfString(text, from, quote) {
  for (let i = from; i < text.length; i += 1) {
    if (text[i] === "\\") {
      i += 1;
    } else if (quote.length === 1 && text[i] === "\n") {
      return i; // an unclosed one-line string ends at the line end; Python reports it
    } else if (text.startsWith(quote, i)) {
      return i + quote.length;
    }
  }
  return -1;
}

/**
 * The menu at the cursor.
 * @param {string} before Text of the open file up to the cursor.
 * @param {Locale} locale
 * @param {string[]} [sources] Texts of all files of the project, for their words.
 * @returns {Suggestion[]}
 */
export function suggest(before, locale, sources = []) {
  const context = analyze(before);
  if (context.kind === "comment") {
    return [];
  }
  if (context.kind === "string") {
    return optionsFor(context.call).map((option) => ({
      label: option, kind: "value", sortText: ORDER.mc, detail: context.call.name,
    }));
  }
  if (context.kind === "member") {
    return context.object === "mc" ? mcSuggestions(locale) : membersOf(context.object, locale);
  }
  const known = new Set();
  const items = [];
  const add = (item) => {
    if (!known.has(item.label) || item.isSnippet) {
      known.add(item.label);
      items.push(item);
    }
  };
  mcSuggestions(locale).forEach(add);
  add({ label: "mc", kind: "variable", sortText: ORDER.mc, detail: "module mc" });
  for (const name of Object.keys(BUILTIN_SIGNATURES)) {
    add({
      label: name, kind: "function", sortText: ORDER.builtin,
      detail: BUILTIN_SIGNATURES[name], documentation: BUILTIN_DOCS[locale][name],
    });
  }
  for (const word of documentWords(sources, before)) {
    add({ label: word, kind: "variable", sortText: ORDER.word });
  }
  for (const keyword of KEYWORDS) {
    add({ label: keyword, kind: "keyword", sortText: ORDER.keyword });
  }
  for (const [key, snippet] of Object.entries(SNIPPETS)) {
    add({
      label: snippet.prefix, kind: "snippet", sortText: ORDER.snippet, detail: SNIPPET_DOCS[locale][key],
      insertText: snippet.body, isSnippet: true, documentation: "```python\n" + plainSnippet(snippet.body) + "\n```",
    });
  }
  return items;
}

/**
 * @param {Locale} locale
 * @returns {Suggestion[]} Every function and class of mc.
 */
function mcSuggestions(locale) {
  return [
    ...MC_FUNCTIONS.map((fn) => ({
      label: fn.name, kind: "function", sortText: ORDER.mc,
      detail: signatureLabel(fn.name, fn.params, fn.returns), documentation: describe(fn.name, fn.params, locale),
    })),
    ...MC_CLASSES.map((cls) => ({
      label: cls.name, kind: "class", sortText: ORDER.mc,
      detail: signatureLabel(cls.name, cls.params), documentation: describe(cls.name, cls.params, locale),
    })),
  ];
}

/**
 * Members of an mc class written by name, such as "Pos." or "MCError.". A variable's type is Jedi's job.
 * @param {string} object
 * @param {Locale} locale
 * @returns {Suggestion[]}
 */
function membersOf(object, locale) {
  const cls = CLASSES.get(object);
  if (!cls) {
    return [];
  }
  const members = MC_DOCS[locale][cls.name].members ?? {};
  return [
    ...cls.attributes.map((attribute) => ({
      label: attribute.name, kind: "field", sortText: ORDER.mc,
      detail: attribute.type, documentation: members[attribute.name],
    })),
    ...cls.methods.map((method) => ({
      label: method.name, kind: "method", sortText: ORDER.mc,
      detail: signatureLabel(method.name, method.params, method.returns), documentation: members[method.name],
    })),
  ];
}

/**
 * Values a string argument may take, such as "replace" for place(..., mode="...").
 * @param {CallFrame | null} call
 * @returns {string[]}
 */
function optionsFor(call) {
  const param = call && paramOf(call);
  return param?.options ?? [];
}

/**
 * @param {CallFrame} call
 * @returns {McParam | undefined} The mc argument being typed.
 */
function paramOf(call) {
  const fn = (call.object === null || call.object === "mc") ? FUNCTIONS.get(call.name) : undefined;
  if (!fn) {
    return undefined;
  }
  return call.keyword ? fn.params.find((param) => param.name === call.keyword) : fn.params[call.argIndex];
}

/**
 * The signature hint inside a call's brackets.
 * @param {string} before Text up to the cursor.
 * @param {Locale} locale
 * @returns {SignatureHint | null}
 */
export function signatureAt(before, locale) {
  const { call } = analyze(before);
  if (!call || (call.object !== null && call.object !== "mc")) {
    return null;
  }
  const fn = FUNCTIONS.get(call.name) ?? CLASSES.get(call.name);
  if (fn) {
    const docs = MC_DOCS[locale][fn.name];
    const label = signatureLabel(fn.name, fn.params, fn.returns);
    const params = paramRanges(fn.name, fn.params.map(paramLabel))
      .map((range, i) => ({ label: range, documentation: docs.params?.[fn.params[i].name] }));
    const index = call.keyword ? fn.params.findIndex((param) => param.name === call.keyword) : call.argIndex;
    return { label, documentation: docs.summary, params, activeParam: Math.max(index, 0) };
  }
  const builtin = BUILTIN_SIGNATURES[call.name];
  if (call.object === null && builtin) {
    const params = builtin.slice(builtin.indexOf("(") + 1, -1).split(", ").filter(Boolean);
    const star = params.findIndex((param) => param.startsWith("*"));
    const index = call.keyword
      ? params.findIndex((param) => param.split("=")[0] === call.keyword)
      : (star !== -1 && call.argIndex >= star ? star : call.argIndex);
    return {
      label: builtin, documentation: BUILTIN_DOCS[locale][call.name],
      params: paramRanges(call.name, params).map((range) => ({ label: range })), activeParam: Math.max(index, 0),
    };
  }
  return null;
}

/**
 * What hovering a name shows: the signature and the text in the student's language.
 * @param {string} name A whole identifier.
 * @param {Locale} locale
 * @returns {string | null} Markdown, or null for a name the static layer does not know.
 */
export function hoverFor(name, locale) {
  const item = FUNCTIONS.get(name) ?? CLASSES.get(name);
  if (item) {
    return "```python\n" + signatureLabel(item.name, item.params, item.returns) + "\n```\n\n" +
      describe(item.name, item.params, locale);
  }
  if (Object.hasOwn(BUILTIN_SIGNATURES, name)) {
    return "```python\n" + BUILTIN_SIGNATURES[name] + "\n```\n\n" + BUILTIN_DOCS[locale][name];
  }
  return null;
}

/**
 * Identifiers of the student's files: their variables, functions and classes.
 * Strings and comments are left out; so are keywords and the word being typed.
 * @param {string[]} sources
 * @param {string} before
 * @returns {string[]} Sorted, each once.
 */
export function documentWords(sources, before = "") {
  const typing = TRAILING_WORD.exec(lastLine(before))[0];
  const words = new Set();
  for (const source of sources) {
    const code = source
      .replace(/("""|''')[\s\S]*?(\1|$)/g, " ")
      .replace(/(["'])(?:\\.|(?!\1)[^\\\n])*(\1|$)/gm, " ")
      .replace(/#.*$/gm, " ");
    for (const [word] of code.matchAll(new RegExp(IDENT.source, "gu"))) {
      if (word.length > 1 && word !== typing && !KEYWORDS.includes(word) && !word.startsWith("__")) {
        words.add(word);
      }
    }
  }
  for (const known of [...FUNCTIONS.keys(), ...CLASSES.keys(), ...Object.keys(BUILTIN_SIGNATURES), "mc"]) {
    words.delete(known);
  }
  return [...words].sort();
}

/**
 * @param {string} name
 * @param {McParam[]} params
 * @param {string} [returns] Shown unless it is None.
 * @returns {string} Such as "place(x, y, z, block, mode=None, world=None)".
 */
function signatureLabel(name, params, returns) {
  const tail = returns && returns !== "None" ? ` -> ${returns}` : "";
  return `${name}(${params.map(paramLabel).join(", ")})${tail}`;
}

/**
 * @param {string} name
 * @param {string[]} labels Arguments as signatureLabel() writes them.
 * @returns {[number, number][]} Where each one is in the signature.
 */
function paramRanges(name, labels) {
  let start = name.length + 1;
  return labels.map((label) => {
    const range = /** @type {[number, number]} */ ([start, start + label.length]);
    start += label.length + 2;
    return range;
  });
}

/** @param {McParam} param */
function paramLabel(param) {
  return param.default === null ? param.name : `${param.name}=${param.default}`;
}

/**
 * The text of an mc name: summary, then each argument.
 * @param {string} name
 * @param {McParam[]} params
 * @param {Locale} locale
 * @returns {string} Markdown.
 */
function describe(name, params, locale) {
  const docs = MC_DOCS[locale][name];
  const lines = params
    .filter((param) => docs.params?.[param.name])
    .map((param) => `- \`${param.name}\` — ${docs.params[param.name]}`);
  return [docs.summary, lines.join("\n")].filter(Boolean).join("\n\n");
}

/**
 * @param {string} body Snippet with $1 and ${1:text} places.
 * @returns {string} What it looks like once inserted with its defaults.
 */
function plainSnippet(body) {
  return body.replace(/\$\{\d+:([^}]*)\}/g, "$1").replace(/\$\{?\d+\}?/g, "");
}
