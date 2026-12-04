// Monaco's side of the IDE hints: registers the completion, signature and hover providers for
// Python and turns the answers of completion.js into Monaco's types.
// Texts are markdown with isTrusted: false and no HTML: nothing in them runs or renders as markup.

import { analyze, hoverFor, signatureAt, suggest } from "./completion.js";

/** @typedef {import("../shared/locale.js").Locale} Locale */

const LANGUAGE = "python";

/**
 * Registers the providers. Monaco keeps them for every model of the language, so call it once.
 * @param {any} monaco The global `monaco`.
 * @param {object} options
 * @param {Locale} options.locale Language of the texts.
 * @param {() => string[]} options.sources Texts of all files of the project, for their words.
 * @returns {{ dispose(): void }}
 */
export function registerHints(monaco, { locale, sources }) {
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
  };

  const completion = monaco.languages.registerCompletionItemProvider(LANGUAGE, {
    triggerCharacters: [".", '"', "'"],
    provideCompletionItems(model, position) {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber, endLineNumber: position.lineNumber,
        startColumn: word.startColumn, endColumn: word.endColumn,
      };
      const suggestions = suggest(textBefore(model, position), locale, sources()).map((item) => ({
        label: item.label,
        kind: KINDS[item.kind],
        detail: item.detail,
        documentation: item.documentation && markdown(item.documentation),
        insertText: item.insertText ?? item.label,
        insertTextRules: item.isSnippet ? CompletionItemInsertTextRule.InsertAsSnippet : undefined,
        sortText: `${item.sortText}${item.label}`,
        range,
      }));
      return { suggestions };
    },
  });

  const signatures = monaco.languages.registerSignatureHelpProvider(LANGUAGE, {
    signatureHelpTriggerCharacters: ["(", ","],
    signatureHelpRetriggerCharacters: [",", "="],
    provideSignatureHelp(model, position) {
      const hint = signatureAt(textBefore(model, position), locale);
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
    provideHover(model, position) {
      const word = model.getWordAtPosition(position);
      if (!word) {
        return null;
      }
      const start = { lineNumber: position.lineNumber, column: word.startColumn };
      const context = analyze(textBefore(model, start));
      // "x.place" is not mc's place, unless x is mc; strings and comments have no names
      const isName = context.kind === "name" || (context.kind === "member" && context.object === "mc");
      const text = isName ? hoverFor(word.word, locale) : null;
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
