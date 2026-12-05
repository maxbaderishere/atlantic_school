// What the IDE hints offer at a place in the code: plain functions over text, no Monaco, so the
// tests run them in Node. ide/hints.ts turns their answers into Monaco's.
//
// This is the static layer (docs/PLAN_ide_hints.md, phase 1): it knows the mc module (the manifest
// the server builds from pylib/atlantic_school, ide/mc-api.ts, given to useMcApi()), common builtins, keywords,
// snippets and the words of the student's files. It does not know
// types: what follows "pos." for a variable comes from Jedi (phase 2).
//
// The worker's prelude runs `import mc` alone: a bare place is offered, hinted and described only
// after the file imports it (`from mc.world import place`, `from mc import *`).
//
// The module tree is kept: "from mc." offers the submodules, "mc.world." and "from mc.world import"
// the names of world. "mc." offers the submodules and every name, as Python does: mc/__init__.py
// imports all of them.

import {
  BUILTIN_DOCS,
  BUILTIN_SIGNATURES,
  KEYWORDS,
  MC_DOCS,
  MC_MODULE_DOCS,
  SNIPPETS,
  SNIPPET_DOCS,
} from "./mc-docs.ts";
import { NO_MC_API } from "./mc-api.ts";
import type { McApi, McClass, McFunction, McParam } from "./mc-api.ts";
import type { Locale } from "../shared/locale.ts";

/** An open call around the cursor. */
export interface CallFrame {
  /** Called name, such as "place". */
  name: string;
  /** What it is called on: "mc" in mc.place(; null for a bare name. */
  object: string | null;
  /** Position of the argument being typed, from 0. */
  argIndex: number;
  /** Name of the keyword argument being typed (mode=...), if any. */
  keyword: string | null;
}

/** What the cursor is in. */
export interface CodeContext {
  /** "module": a module name after `import` or `from`; "import": a name after `from <module> import`. */
  kind: "name" | "member" | "string" | "comment" | "module" | "import";
  /** Typed part of the word or, in a string, of the text. */
  prefix: string;
  /**
   * "member": the name before the dot, such as "mc" or "mc.world";
   * null when a call, an index or a string is (get_player_pos().), whose type only Jedi knows.
   * "module": the package typed so far, "" or "mc". "import": the module, such as "mc.world".
   */
  object: string | null;
  /** The innermost open call, if the cursor is in its brackets. */
  call: CallFrame | null;
}

export interface Suggestion {
  label: string;
  kind: "function" | "class" | "field" | "method" | "variable" | "keyword" | "snippet" | "value" | "module";
  /** Shown next to the label: a signature or the snippet's purpose. */
  detail?: string;
  /** Markdown. */
  documentation?: string;
  /** When it differs from the label. */
  insertText?: string;
  /** insertText is in snippet syntax ($1, ${1:text}). */
  isSnippet?: boolean;
  /** Order in the menu: mc first, then the student's words, then Python. */
  sortText: string;
}

export interface SignatureHint {
  /** Whole signature, such as "place(x, y, z, block, mode=None, world=None)". */
  label: string;
  documentation?: string;
  /**
   * Where each argument is in `label`, as [start, end): a name may also occur earlier,
   * "y" in "spawn_entity(x, y".
   */
  params: { label: [number, number]; documentation?: string }[];
  activeParam: number;
}

const IDENT = /[\p{L}_][\p{L}\p{N}_]*/u;
const IDENT_AT = /[\p{L}_][\p{L}\p{N}_]*/uy;
const IDENT_START = /[\p{L}_]/u;
const TRAILING_WORD = /[\p{L}_][\p{L}\p{N}_]*$|$/u;
const MEMBER = /([\p{L}_][\p{L}\p{N}_]*(?:\.[\p{L}_][\p{L}\p{N}_]*)*)\s*\.\s*([\p{L}_][\p{L}\p{N}_]*)?$/u;
/** A dot after a call, an index or a string: "get_player_pos().", "names[0].", '"a".' */
const AFTER_DOT = /[)\]}"'\p{L}\p{N}_]\s*\.\s*([\p{L}_][\p{L}\p{N}_]*)?$/u;
const STRING_PREFIXES = /^[rRbBuUfF]{0,2}$/;
/** `import a, mc.wo` and `from mc.wo`: the dotted name being typed, split at its last dot. */
const IMPORT_MODULE =
  /^[ \t]*import[ \t]+(?:[\p{L}\p{N}_.]+(?:[ \t]+as[ \t]+[\p{L}\p{N}_]+)?[ \t]*,[ \t]*)*((?:[\p{L}_][\p{L}\p{N}_]*\.)*)([\p{L}_][\p{L}\p{N}_]*)?$/u;
const FROM_MODULE = /^[ \t]*from[ \t]+((?:[\p{L}_][\p{L}\p{N}_]*\.)*)([\p{L}_][\p{L}\p{N}_]*)?$/u;
/** `from mc.world import pl` or `from mc import (place,\n wa`: the module and the name being typed. */
const FROM_IMPORT = /(?:^|\n)[ \t]*from[ \t]+([\p{L}\p{N}_.]+)[ \t]+import[ \t]+(?:\([^)]*|[^\n(]*)$/u;
/** How far back a `from ... import (` may start. */
const IMPORT_LOOKBACK = 2000;
/** The student's own names for mc and its submodules: `import mc.world as w`, `from mc import world`. */
const IMPORT_AS =
  /^[ \t]*import[ \t]+(mc(?:\.[\p{L}_][\p{L}\p{N}_]*)?)[ \t]+as[ \t]+([\p{L}_][\p{L}\p{N}_]*)/gmu;
const FROM_MC_IMPORT = /^[ \t]*from[ \t]+mc[ \t]+import[ \t]+\(?([^)\n#]*)/gmu;
/** `from mc import ...` and `from mc.world import ...`: the module and the names. */
const FROM_MC_ANY_IMPORT =
  /^[ \t]*from[ \t]+(mc(?:\.[\p{L}_][\p{L}\p{N}_]*)?)[ \t]+import[ \t]+\(?([^)\n#]*)/gmu;

/** Menu order: lower sorts first. */
export const ORDER = Object.freeze({
  mc: "0",
  word: "1",
  snippet: "2",
  builtin: "3",
  keyword: "4",
  rest: "5",
});

const PACKAGE = "mc";

// The tables of mc-docs.ts are looked up by names of the student's code, so they are read as
// plain string maps here.
const BUILTINS: Readonly<Record<string, string>> = BUILTIN_SIGNATURES;
const BUILTIN_TEXTS: Readonly<Record<Locale, Readonly<Record<string, string>>>> = BUILTIN_DOCS;
const SNIPPET_TEXTS: Readonly<Record<Locale, Readonly<Record<string, string>>>> = SNIPPET_DOCS;
const KEYWORD_LIST: readonly string[] = KEYWORDS;

function isKeyword(word: string): boolean {
  return KEYWORD_LIST.includes(word);
}

/** The signature of a builtin the static layer knows, by its own name. */
function ownBuiltin(name: string): string | undefined {
  return Object.hasOwn(BUILTINS, name) ? BUILTINS[name] : undefined;
}

/** `returns` of a function; a class has none. */
function returnsOf(item: McFunction | McClass): string | undefined {
  return "returns" in item ? item.returns : undefined;
}

let API: McApi = NO_MC_API;
let FUNCTIONS = new Map<string, McFunction>();
let CLASSES = new Map<string, McClass>();
/** Submodules of mc, such as "world", in alphabetical order. */
let MODULES: string[] = [];
/** Module ("mc", "world") -> its docstring. */
let MODULE_DOCS = new Map<string, string>();

/**
 * Tells the static layer what mc offers: the manifest from ide/mc-api.ts. Until then it knows no
 * mc and leaves the mc tree to Jedi.
 */
export function useMcApi(api: McApi): void {
  API = api;
  FUNCTIONS = new Map(api.functions.map((fn): [string, McFunction] => [fn.name, fn]));
  CLASSES = new Map(api.classes.map((cls): [string, McClass] => [cls.name, cls]));
  MODULES = [...new Set([...api.functions, ...api.classes].map((item) => item.module))].sort();
  MODULE_DOCS = new Map(api.modules.map((module): [string, string] => [module.name, module.doc]));
}

function mcItems(): Array<McFunction | McClass> {
  return [...API.functions, ...API.classes];
}

/**
 * What a module of mc is for, in the student's language when mc-docs.ts has it, else its docstring.
 * @param module "mc" or a submodule.
 */
function moduleText(module: string, locale: Locale): string {
  return MC_MODULE_DOCS[locale][module] ?? MODULE_DOCS.get(module) ?? "";
}

/**
 * Reads the code before the cursor: in a comment, in a string, after a dot, in a call's brackets.
 * One pass from the start, so strings and comments are never taken for code.
 * @param before Text of the file up to the cursor.
 */
export function analyze(before: string): CodeContext {
  const stack: { call: CallFrame | null }[] = [];
  /** Last identifier and the dotted name it ends, while nothing else came after it. */
  let lastName: string | null = null;
  let lastObject: string | null = null;
  let afterDot = false;
  let i = 0;
  while (i < before.length) {
    const ch = before.charAt(i);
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
        return {
          kind: "string",
          prefix: before.slice(i + quote.length),
          object: null,
          call: top(stack),
        };
      }
      i = end;
      lastName = null;
      continue;
    }
    if (IDENT_START.test(ch)) {
      IDENT_AT.lastIndex = i;
      const word = IDENT_AT.exec(before)?.[0] ?? "";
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
      const callName = ch === "(" && lastName !== null && !isKeyword(lastName) ? lastName : null;
      stack.push({
        call: callName !== null ? { name: callName, object: lastObject, argIndex: 0, keyword: null } : null,
      });
    } else if (ch === ")" || ch === "]" || ch === "}") {
      stack.pop();
    } else if (ch === "," && stack.length) {
      const frame = stack.at(-1)?.call;
      if (frame) {
        frame.argIndex += 1;
        frame.keyword = null;
      }
    } else if (ch === "=" && stack.length && before[i + 1] !== "=") {
      const previous = before[i - 1];
      if (previous === undefined || !"=!<>".includes(previous)) {
        const frame = stack.at(-1)?.call;
        if (frame && lastName && lastObject === null) {
          frame.keyword = lastName;
        }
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
  const fromImport = FROM_IMPORT.exec(before.slice(-IMPORT_LOOKBACK));
  if (fromImport) {
    return {
      kind: "import",
      prefix: TRAILING_WORD.exec(line)?.[0] ?? "",
      object: fromImport[1] ?? "",
      call: null,
    };
  }
  const moduleName = IMPORT_MODULE.exec(line) ?? FROM_MODULE.exec(line);
  if (moduleName) {
    return {
      kind: "module",
      prefix: moduleName[2] ?? "",
      object: (moduleName[1] ?? "").slice(0, -1),
      call: null,
    };
  }
  const member = MEMBER.exec(line);
  if (member) {
    return { kind: "member", prefix: member[2] ?? "", object: member[1] ?? null, call: top(stack) };
  }
  const afterValue = AFTER_DOT.exec(line);
  if (afterValue) {
    return { kind: "member", prefix: afterValue[1] ?? "", object: null, call: top(stack) };
  }
  return { kind: "name", prefix: TRAILING_WORD.exec(line)?.[0] ?? "", object: null, call: top(stack) };
}

/** @returns Its last line: dots and words never span lines here. */
function lastLine(text: string): string {
  return text.slice(text.lastIndexOf("\n") + 1);
}

/** @returns The innermost bracket, if it is a call. */
function top(stack: { call: CallFrame | null }[]): CallFrame | null {
  return stack.length ? (stack.at(-1)?.call ?? null) : null;
}

/**
 * @param from Index just after the opening quote.
 * @param quote ' " ''' or """.
 * @returns Index just after the closing quote; -1 when the string is still open.
 */
function closeOfString(text: string, from: number, quote: string): number {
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
 * @param before Text of the open file up to the cursor.
 * @param sources Texts of all files of the project, for their words.
 * @param options.words Offer the words of the files; off when Jedi gives the names.
 */
export function suggest(
  before: string,
  locale: Locale,
  sources: string[] = [],
  { words = true }: { words?: boolean } = {},
): Suggestion[] {
  const context = analyze(before);
  if (context.kind === "comment") {
    return [];
  }
  if (context.kind === "string") {
    return optionsFor(context.call, before).map((option): Suggestion => ({
      label: option,
      kind: "value",
      sortText: ORDER.mc,
      detail: context.call?.name,
    }));
  }
  if (context.kind === "module") {
    if (context.object === "") {
      return [packageSuggestion(locale)];
    }
    return context.object === PACKAGE ? moduleSuggestions(locale) : [];
  }
  if (context.kind === "import") {
    return namesOf(resolve(context.object ?? "", ""), locale);
  }
  if (context.kind === "member") {
    const target = context.object && resolve(context.object, before);
    return target ? namesOf(target, locale) : [];
  }
  const known = new Set<string>();
  const items: Suggestion[] = [];
  const add = (item: Suggestion): void => {
    if (!known.has(item.label) || item.isSnippet) {
      known.add(item.label);
      items.push(item);
    }
  };
  add(packageSuggestion(locale));
  // Bare mc names only once imported: the prelude runs `import mc` alone
  const imported = importedNames(before);
  for (const item of mcSuggestions(locale)) {
    for (const [local, name] of imported) {
      if (name === item.label) {
        add(local === name ? item : { ...item, label: local });
      }
    }
  }
  for (const name of Object.keys(BUILTINS)) {
    add({
      label: name,
      kind: "function",
      sortText: ORDER.builtin,
      detail: BUILTINS[name],
      documentation: BUILTIN_TEXTS[locale][name],
    });
  }
  for (const word of words ? documentWords(sources, before) : []) {
    add({ label: word, kind: "variable", sortText: ORDER.word });
  }
  for (const keyword of KEYWORDS) {
    add({ label: keyword, kind: "keyword", sortText: ORDER.keyword });
  }
  for (const [key, snippet] of Object.entries(SNIPPETS)) {
    add({
      label: snippet.prefix,
      kind: "snippet",
      sortText: ORDER.snippet,
      detail: SNIPPET_TEXTS[locale][key],
      insertText: snippet.body,
      isSnippet: true,
      documentation: "```python\n" + plainSnippet(snippet.body) + "\n```",
    });
  }
  return items;
}

/** What a dotted name in the code is: mc itself, one of its submodules or one of its classes. */
type Target = { kind: "package" } | { kind: "module"; name: string } | { kind: "class"; name: string };

/**
 * What a dotted name stands for, through the student's imports: "mc", "mc.world", "world" after
 * `from mc import world`, "w" after `import mc.world as w`, "Pos".
 * @param code The file's text, for its imports.
 */
function resolve(object: string, code: string): Target | null {
  const aliases = moduleAliases(code);
  const [head = "", ...rest] = object.split(".");
  const start = aliases.get(head) ?? (head === PACKAGE ? PACKAGE : null);
  if (start === null) {
    return CLASSES.has(object) ? { kind: "class", name: object } : null;
  }
  const path = [start, ...rest].join(".");
  if (path === PACKAGE) {
    return { kind: "package" };
  }
  const [, module, name, more] = path.split(".");
  if (module === undefined || !MODULES.includes(module) || more !== undefined) {
    return null;
  }
  if (name === undefined) {
    return { kind: "module", name: module };
  }
  return CLASSES.has(name) ? { kind: "class", name } : null; // mc.models.Pos.
}

/** @returns Name in the code -> "mc" or "mc.<submodule>". */
function moduleAliases(code: string): Map<string, string> {
  const aliases = new Map<string, string>();
  for (const [, module, alias] of code.matchAll(IMPORT_AS)) {
    if (module !== undefined && alias !== undefined) {
      aliases.set(alias, module);
    }
  }
  for (const [, names] of code.matchAll(FROM_MC_IMPORT)) {
    for (const part of (names ?? "").split(",")) {
      const [name, alias] = part.trim().split(/\s+as\s+/);
      if (name !== undefined && MODULES.includes(name)) {
        aliases.set(alias ?? name, `${PACKAGE}.${name}`);
      }
    }
  }
  return aliases;
}

/**
 * mc functions and classes the code imported by name: `from mc.world import place, fill as f`,
 * `from mc import *`, `from mc.player import *`.
 * @returns Name in the code -> name in mc.
 */
function importedNames(code: string): Map<string, string> {
  const names = new Map<string, string>();
  for (const [, module, list] of code.matchAll(FROM_MC_ANY_IMPORT)) {
    const target = resolve(module ?? "", "");
    if (target?.kind !== "package" && target?.kind !== "module") {
      continue;
    }
    const available = new Set(
      mcItems()
        .filter((item) => target.kind === "package" || item.module === target.name)
        .map((item) => item.name),
    );
    for (const part of (list ?? "").split(",")) {
      const [name, alias] = part.trim().split(/\s+as\s+/);
      if (name === "*") {
        available.forEach((each) => names.set(each, each));
      } else if (name !== undefined && available.has(name)) {
        names.set(alias ?? name, name);
      }
    }
  }
  return names;
}

/** What can follow a dot or `import` after a target. */
function namesOf(target: Target | null, locale: Locale): Suggestion[] {
  if (target?.kind === "package") {
    return [...moduleSuggestions(locale), ...mcSuggestions(locale)];
  }
  if (target?.kind === "module") {
    return mcSuggestions(locale, target.name);
  }
  if (target?.kind === "class") {
    return membersOf(target.name, locale);
  }
  return [];
}

/** @returns The mc package itself. */
function packageSuggestion(locale: Locale): Suggestion {
  return {
    label: PACKAGE,
    kind: "module",
    sortText: ORDER.mc,
    detail: PACKAGE,
    documentation: moduleText(PACKAGE, locale),
  };
}

/** @returns The submodules of mc, before its names. */
function moduleSuggestions(locale: Locale): Suggestion[] {
  return MODULES.map((module): Suggestion => ({
    label: module,
    kind: "module",
    sortText: `${ORDER.mc}0`,
    detail: `${PACKAGE}.${module}`,
    documentation: moduleDoc(module, locale),
  }));
}

/** @returns Markdown: what the submodule is for and its names. */
function moduleDoc(module: string, locale: Locale): string {
  const names = mcItems()
    .filter((item) => item.module === module)
    .map((item) => `\`${item.name}\``);
  return `${moduleText(module, locale)}\n\n${names.join(", ")}`;
}

/**
 * @param module Only the names of this submodule; every name of mc when omitted.
 * @returns Functions and classes of mc.
 */
function mcSuggestions(locale: Locale, module?: string): Suggestion[] {
  const inModule = (item: McFunction | McClass): boolean => module === undefined || item.module === module;
  return [
    ...API.functions.filter(inModule).map((fn): Suggestion => ({
      label: fn.name,
      kind: "function",
      sortText: ORDER.mc,
      detail: signatureLabel(fn.name, fn.params, fn.returns),
      documentation: describe(fn.name, fn.params, locale),
    })),
    ...API.classes.filter(inModule).map((cls): Suggestion => ({
      label: cls.name,
      kind: "class",
      sortText: ORDER.mc,
      detail: signatureLabel(cls.name, cls.params),
      documentation: describe(cls.name, cls.params, locale),
    })),
  ];
}

/**
 * Members of an mc class written by name, such as "Pos." or "MinecraftError.". A variable's type is Jedi's job.
 */
function membersOf(object: string, locale: Locale): Suggestion[] {
  const cls = CLASSES.get(object);
  if (!cls) {
    return [];
  }
  const members = MC_DOCS[locale][cls.name]?.members ?? {};
  return [
    ...cls.attributes.map((attribute): Suggestion => ({
      label: attribute.name,
      kind: "field",
      sortText: ORDER.mc,
      detail: attribute.type,
      documentation: members[attribute.name] ?? (attribute.doc || undefined),
    })),
    ...cls.methods.map((method): Suggestion => ({
      label: method.name,
      kind: "method",
      sortText: ORDER.mc,
      detail: signatureLabel(method.name, method.params, method.returns),
      documentation: members[method.name] ?? (method.doc || undefined),
    })),
  ];
}

/** Values a string argument may take, such as "replace" for place(..., mode="..."). */
function optionsFor(call: CallFrame | null, code: string): string[] {
  const param = call ? paramOf(call, code) : null;
  return param?.options ?? [];
}

/**
 * @param code The file's text, for its imports.
 * @returns The mc argument being typed.
 */
function paramOf(call: CallFrame, code: string): McParam | undefined {
  const fn = mcCallee(call, code);
  if (!fn) {
    return undefined;
  }
  return call.keyword ? fn.params.find((param) => param.name === call.keyword) : fn.params[call.argIndex];
}

/**
 * The mc function or class a call is to: mc.place(, mc.world.place(, w.place( after
 * `import mc.world as w`, place( after `from mc.world import place`. Not wall.place(, not
 * mc.player.place(, not a bare place( that was never imported.
 * @param code The file's text, for its imports.
 */
function mcCallee(call: CallFrame, code: string): McFunction | McClass | undefined {
  return mcItem(call.name, call.object, code);
}

/**
 * @param object What the name follows a dot of; null for a bare name.
 */
function mcItem(name: string, object: string | null, code: string): McFunction | McClass | undefined {
  if (object === null) {
    const imported = importedNames(code).get(name); // the prelude imports mc alone
    return imported === undefined ? undefined : (FUNCTIONS.get(imported) ?? CLASSES.get(imported));
  }
  const item = FUNCTIONS.get(name) ?? CLASSES.get(name);
  if (!item) {
    return undefined;
  }
  const target = resolve(object, code);
  if (target?.kind === "package" || (target?.kind === "module" && target.name === item.module)) {
    return item;
  }
  return undefined;
}

/**
 * The signature hint inside a call's brackets.
 * @param before Text up to the cursor.
 */
export function signatureAt(before: string, locale: Locale): SignatureHint | null {
  const { call } = analyze(before);
  if (!call) {
    return null;
  }
  const fn = mcCallee(call, before);
  if (fn) {
    const docs = textsOf(fn, locale);
    const label = signatureLabel(fn.name, fn.params, returnsOf(fn));
    const params = paramRanges(fn.name, fn.params.map(paramLabel)).map((range, i) => ({
      label: range,
      documentation: docs.params[fn.params[i]?.name ?? ""] || undefined,
    }));
    const index = call.keyword ? fn.params.findIndex((param) => param.name === call.keyword) : call.argIndex;
    return { label, documentation: docs.summary, params, activeParam: Math.max(index, 0) };
  }
  const builtin = ownBuiltin(call.name);
  if (call.object === null && builtin) {
    const params = builtin
      .slice(builtin.indexOf("(") + 1, -1)
      .split(", ")
      .filter(Boolean);
    const star = params.findIndex((param) => param.startsWith("*"));
    const index = call.keyword
      ? params.findIndex((param) => param.split("=")[0] === call.keyword)
      : star !== -1 && call.argIndex >= star
        ? star
        : call.argIndex;
    return {
      label: builtin,
      documentation: BUILTIN_TEXTS[locale][call.name],
      params: paramRanges(call.name, params).map((range) => ({ label: range })),
      activeParam: Math.max(index, 0),
    };
  }
  return null;
}

/**
 * What hovering a word shows, with what comes before it: "place" in wall.place is not mc's.
 * @param before Text of the file up to the start of the word.
 * @param name The whole word.
 * @returns Markdown, or null when there is nothing to say.
 */
export function hoverAt(before: string, name: string, locale: Locale): string | null {
  const context = analyze(before);
  if (context.kind === "name") {
    const item = mcItem(name, null, before);
    if (item) {
      return hoverFor(item.name, locale);
    }
    return Object.hasOwn(BUILTINS, name) ? hoverFor(name, locale) : null;
  }
  if (context.kind === "member" && context.object !== null) {
    const target = resolve(context.object, before);
    if (target?.kind === "package" && MODULES.includes(name)) {
      return moduleHover(name, locale);
    }
    return mcItem(name, context.object, before) ? hoverFor(name, locale) : null;
  }
  if (context.kind === "module") {
    if (context.object === "" && name === PACKAGE) {
      return moduleText(PACKAGE, locale);
    }
    return context.object === PACKAGE && MODULES.includes(name) ? moduleHover(name, locale) : null;
  }
  if (context.kind === "import") {
    const target = resolve(context.object ?? "", "");
    if (target?.kind === "package" && MODULES.includes(name)) {
      return moduleHover(name, locale);
    }
    return mcItem(name, context.object, "") ? hoverFor(name, locale) : null;
  }
  return null;
}

function moduleHover(module: string, locale: Locale): string {
  return "```python\nmc." + module + "\n```\n\n" + moduleDoc(module, locale);
}

/**
 * What hovering a name shows: the signature and the text in the student's language.
 * @param name A whole identifier.
 * @returns Markdown, or null for a name the static layer does not know.
 */
export function hoverFor(name: string, locale: Locale): string | null {
  const item = FUNCTIONS.get(name) ?? CLASSES.get(name);
  if (item) {
    return (
      "```python\n" +
      signatureLabel(item.name, item.params, returnsOf(item)) +
      "\n```\n\n" +
      describe(item.name, item.params, locale)
    );
  }
  const builtin = ownBuiltin(name);
  if (builtin !== undefined) {
    return "```python\n" + builtin + "\n```\n\n" + String(BUILTIN_TEXTS[locale][name]);
  }
  return null;
}

/**
 * Whether the static layer knows what may come at the cursor better than Jedi: the mc tree
 * (mc., mc.world., from mc.world import, import mc.), with texts in the student's language.
 * @param before Text of the file up to the cursor.
 */
export function staticKnows(before: string): boolean {
  if (!API.modules.length) {
    return false; // no manifest: Jedi reads mc itself
  }
  const context = analyze(before);
  if (context.kind === "member") {
    return context.object !== null && resolve(context.object, before) !== null;
  }
  if (context.kind === "import") {
    return resolve(context.object ?? "", "") !== null;
  }
  return context.kind === "module" && context.object === PACKAGE;
}

/**
 * Texts of a name Jedi found, when the static layer has them in the student's language:
 * an mc function, class or submodule, or a common builtin.
 * @param fullName Where Jedi says it is defined: "mc.world.place", "builtins.print".
 */
export function knownDoc(
  fullName: string | null,
  locale: Locale,
): { detail: string; documentation: string } | null {
  const [root, first, second, ...more] = (fullName ?? "").split(".");
  if (more.length) {
    return null;
  }
  if (root === "builtins" && second === undefined && first !== undefined) {
    const builtin = ownBuiltin(first);
    if (builtin !== undefined) {
      return { detail: builtin, documentation: String(BUILTIN_TEXTS[locale][first]) };
    }
  }
  if (root !== PACKAGE) {
    return null;
  }
  if (first === undefined) {
    return { detail: PACKAGE, documentation: moduleText(PACKAGE, locale) };
  }
  if (second === undefined) {
    return MODULES.includes(first)
      ? { detail: `${PACKAGE}.${first}`, documentation: moduleDoc(first, locale) }
      : null;
  }
  const item = FUNCTIONS.get(second) ?? CLASSES.get(second);
  if (!item || item.module !== first) {
    return null;
  }
  return {
    detail: signatureLabel(item.name, item.params, returnsOf(item)),
    documentation: describe(item.name, item.params, locale),
  };
}

/**
 * Identifiers of the student's files: their variables, functions and classes.
 * Strings and comments are left out; so are keywords and the word being typed.
 * @returns Sorted, each once.
 */
export function documentWords(sources: string[], before = ""): string[] {
  const typing = TRAILING_WORD.exec(lastLine(before))?.[0] ?? "";
  const words = new Set<string>();
  for (const source of sources) {
    const code = source
      .replace(/("""|''')[\s\S]*?(\1|$)/g, " ")
      .replace(/(["'])(?:\\.|(?!\1)[^\\\n])*(\1|$)/gm, " ")
      .replace(/#.*$/gm, " ");
    for (const [word] of code.matchAll(new RegExp(IDENT.source, "gu"))) {
      if (word.length > 1 && word !== typing && !isKeyword(word) && !word.startsWith("__")) {
        words.add(word);
      }
    }
  }
  for (const known of [...FUNCTIONS.keys(), ...CLASSES.keys(), ...Object.keys(BUILTINS), "mc"]) {
    words.delete(known);
  }
  return [...words].sort();
}

/**
 * @param returns Shown unless it is None.
 * @returns Such as "place(x, y, z, block, mode=None, world=None)".
 */
function signatureLabel(name: string, params: McParam[], returns?: string): string {
  const tail = returns && returns !== "None" ? ` -> ${returns}` : "";
  return `${name}(${params.map(paramLabel).join(", ")})${tail}`;
}

/**
 * @param labels Arguments as signatureLabel() writes them.
 * @returns Where each one is in the signature.
 */
function paramRanges(name: string, labels: string[]): [number, number][] {
  let start = name.length + 1;
  return labels.map((label) => {
    const range: [number, number] = [start, start + label.length];
    start += label.length + 2;
    return range;
  });
}

function paramLabel(param: McParam): string {
  return param.default === null ? param.name : `${param.name}=${param.default}`;
}

/**
 * The text of an mc name: summary, then each argument.
 * @returns Markdown.
 */
function describe(name: string, params: McParam[], locale: Locale): string {
  const item = FUNCTIONS.get(name) ?? CLASSES.get(name);
  const docs = textsOf(item ?? { name, doc: "", params }, locale);
  const lines = params
    .filter((param) => docs.params[param.name])
    .map((param) => `- \`${param.name}\` — ${docs.params[param.name]}`);
  return [docs.summary, lines.join("\n")].filter(Boolean).join("\n\n");
}

/**
 * The texts of an mc name: in the student's language from mc-docs.ts where it has them, else the
 * docstrings of the manifest. A new function of mc needs no text to be offered.
 */
function textsOf(
  item: { name: string; doc: string; params: McParam[] },
  locale: Locale,
): { summary: string; params: Record<string, string> } {
  const docs = MC_DOCS[locale][item.name];
  const params = Object.fromEntries(
    item.params.map((param) => [param.name, docs?.params?.[param.name] ?? param.doc ?? ""]),
  );
  return { summary: docs?.summary ?? item.doc ?? "", params };
}

/**
 * @param body Snippet with $1 and ${1:text} places.
 * @returns What it looks like once inserted with its defaults.
 */
function plainSnippet(body: string): string {
  return body.replace(/\$\{\d+:([^}]*)\}/g, "$1").replace(/\$\{?\d+\}?/g, "");
}
