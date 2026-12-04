// Monaco's side of the IDE hints: registers the completion, signature and hover providers for
// Python and turns the hints' answers into Monaco's types.
// Texts are markdown with isTrusted: false and no HTML: nothing in them runs or renders as markup.
//
// Two layers (docs/PLAN_ide_hints.md):
//   - static (completion.js): mc, common builtins, keywords, snippets; texts in the student's language;
//   - Jedi (lang-client.js -> worker/lang-worker.js), once it is loaded: types after a dot, the
//     names in scope, the student's modules, signatures and docstrings of everything else.
// The static layer answers first where it knows best (the mc tree, mc's signatures, strings,
// comments); Jedi answers the rest. When Jedi is not ready, is slow or fails, the static answer stays.

import { analyze, hoverAt, signatureAt, staticKnows, suggest } from "./completion.js";
import { describedTexts, fromJedi, hoverFromJedi, mergeNames, signatureFromJedi } from "./jedi-hints.js";

/** @typedef {import("../shared/locale.js").Locale} Locale */
/** @typedef {import("./completion.js").Suggestion} Suggestion */

const LANGUAGE = "python";

/** A stand-in for the language client while Jedi is not there at all. */
const NO_JEDI = Object.freeze({ isReady: () => false, ask: async () => null });

/**
 * Registers the providers. Monaco keeps them for every model of the language, so call it once.
 * @param {any} monaco The global `monaco`.
 * @param {object} options
 * @param {Locale} options.locale Language of the texts.
 * @param {() => string[]} options.sources Texts of all files of the project, for their words.
 * @param {Pick<import("./lang-client.js").LangClient, "isReady" | "ask">} [options.jedi] Jedi's answers.
 * @returns {{ dispose(): void }}
 */
export function registerHints(monaco, { locale, sources, jedi = NO_JEDI }) {
  const { CompletionItemKind, CompletionItemInsertTextRule } = monaco.languages;
  const KINDS = {
    function: CompletionItemKind.Function,
    class: CompletionItemKind.Class,
    field: CompletionItemKind.Field,
    method: CompletionItemKind.Method,
    variable: CompletionItemKind.Variable,
    keyword: CompletionItemKind.Keyword,
    snippet: CompletionItemKind.Snippet,
    value: CompletionItemKind.EnumMember,
    module: CompletionItemKind.Module,
  };

  /**
   * @param {Suggestion[]} items
   * @param {object} range
   * @param {object | null} where For items Jedi describes when shown.
   */
  const toMonaco = (items, range, where) => items.map((item) => ({
    label: item.label,
    kind: KINDS[item.kind],
    detail: item.detail,
    documentation: item.documentation && markdown(item.documentation),
    insertText: item.insertText ?? item.label,
    insertTextRules: item.isSnippet ? CompletionItemInsertTextRule.InsertAsSnippet : undefined,
    sortText: `${item.sortText}${item.label}`,
    range,
    describeWith: item.describe && where ? { ...where, name: item.label } : undefined,
  }));

  const completion = monaco.languages.registerCompletionItemProvider(LANGUAGE, {
    triggerCharacters: [".", '"', "'"],
    async provideCompletionItems(model, position, _context, token) {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber, endLineNumber: position.lineNumber,
        startColumn: word.startColumn, endColumn: word.endColumn,
      };
      const before = textBefore(model, position);
      const context = analyze(before);
      const staticOnly = () => ({ suggestions: toMonaco(suggest(before, locale, sources()), range, null) });
      if (context.kind === "string" || context.kind === "comment" || !jedi.isReady() || staticKnows(before)) {
        return staticOnly();
      }
      const where = askedAbout(model, position);
      const found = await jedi.ask("complete", where);
      if (token?.isCancellationRequested) {
        return { suggestions: [] };
      }
      if (!found) {
        return staticOnly();
      }
      const items = context.kind === "name"
        ? mergeNames(suggest(before, locale, [], { words: false }), found, locale)
        : fromJedi(found, locale);
      return { suggestions: toMonaco(items, range, where) };
    },
    async resolveCompletionItem(item) {
      if (!item.describeWith) {
        return item;
      }
      const texts = describedTexts(await jedi.ask("describe", item.describeWith));
      return {
        ...item,
        detail: texts.detail ?? item.detail,
        documentation: texts.documentation ? markdown(texts.documentation) : item.documentation,
      };
    },
  });

  const signatures = monaco.languages.registerSignatureHelpProvider(LANGUAGE, {
    signatureHelpTriggerCharacters: ["(", ","],
    signatureHelpRetriggerCharacters: [",", "="],
    async provideSignatureHelp(model, position) {
      let hint = signatureAt(textBefore(model, position), locale);
      if (!hint && jedi.isReady()) {
        const found = await jedi.ask("signatures", askedAbout(model, position));
        hint = found && signatureFromJedi(found, locale);
      }
      if (!hint) {
        return null;
      }
      return {
        value: {
          signatures: [{
            label: hint.label,
            documentation: hint.documentation && markdown(hint.documentation),
            parameters: hint.params.map((param) => ({
              label: param.label,
              documentation: param.documentation && markdown(param.documentation),
            })),
          }],
          activeSignature: 0,
          activeParameter: hint.activeParam,
        },
        dispose() {},
      };
    },
  });

  const hover = monaco.languages.registerHoverProvider(LANGUAGE, {
    async provideHover(model, position) {
      const word = model.getWordAtPosition(position);
      if (!word) {
        return null;
      }
      // What precedes the word matters: wall.place is not mc's place, mc.world.place is
      const start = { lineNumber: position.lineNumber, column: word.startColumn };
      const before = textBefore(model, start);
      let text = hoverAt(before, word.word, locale);
      const context = analyze(before);
      if (!text && jedi.isReady() && context.kind !== "string" && context.kind !== "comment") {
        text = hoverFromJedi(await jedi.ask("hover", askedAbout(model, position)), locale);
      }
      if (!text) {
        return null;
      }
      return {
        range: {
          startLineNumber: position.lineNumber, endLineNumber: position.lineNumber,
          startColumn: word.startColumn, endColumn: word.endColumn,
        },
        contents: [markdown(text)],
      };
    },
  });

  return {
    dispose() {
      completion.dispose();
      signatures.dispose();
      hover.dispose();
    },
  };
}

/**
 * What Jedi needs to know about a place in a file.
 * @param {any} model
 * @param {{ lineNumber: number, column: number }} position
 */
function askedAbout(model, position) {
  return {
    source: model.getValue(),
    path: model.uri.path.split("/").pop(), // editor.js names models Uri.file("main.py")
    line: position.lineNumber,
    column: position.column,
  };
}

/**
 * @param {any} model
 * @param {{ lineNumber: number, column: number }} position
 * @returns {string} The model's text up to the position.
 */
function textBefore(model, position) {
  return model.getValueInRange({
    startLineNumber: 1, startColumn: 1, endLineNumber: position.lineNumber, endColumn: position.column,
  });
}

/** @param {string} value */
function markdown(value) {
  return { value, isTrusted: false, supportHtml: false };
}
