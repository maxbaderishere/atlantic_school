// Mistakes found before a run (pylib/mcide_check.py, asked through the language worker) as
// underlines in the editor: red for what Python cannot read, yellow for an unknown name.
// explain() and toMarker() are plain functions, so the tests run them in Node; watchMistakes()
// ties them to Monaco and the editor.

import type * as monaco from "monaco-editor/editor/editor.api.js";

import type { Locale } from "../shared/locale.ts";
import type { LangClient } from "./lang-client.ts";

/** One item of Hints.check. */
export interface Mistake {
  kind: "syntax" | "unknown_name" | "unknown_member";
  line: number;
  column: number;
  end_line: number;
  end_column: number;
  /** Python's message, for "syntax". */
  message: string;
  /** The unknown name. */
  name: string | null;
  /** The closest known name. */
  suggestion: string | null;
  /**
   * "mc.world.place" for an mc name used without mc.; for an unknown member, the module it was
   * looked for in.
   */
  where: string | null;
}

/** Marker owner in Monaco: our markers are replaced together. */
export const MARKER_OWNER = "mcide-check";

/** Ask after the student stops typing for this long. */
const CHECK_DELAY_MS = 600;

/** Python's syntax messages in the student's language; the first match wins. $1, $2: the groups. */
const SYNTAX: readonly ({ pattern: RegExp } & Record<Locale, string>)[] = Object.freeze([
  {
    pattern: /^expected ':'/,
    ru: "Здесь нужно двоеточие «:» в конце строки.",
    "pt-br": "Falta dois-pontos «:» no fim da linha.",
  },
  {
    pattern: /^unterminated (?:triple-quoted )?string literal/,
    ru: "Текст не закрыт: не хватает кавычки.",
    "pt-br": "O texto não foi fechado: falta uma aspa.",
  },
  {
    pattern: /^'(.)' was never closed/,
    ru: "Скобка «$1» не закрыта.",
    "pt-br": "O parêntese «$1» não foi fechado.",
  },
  {
    pattern: /^closing parenthesis '(.)' does not match opening parenthesis '(.)'/,
    ru: "Скобка «$1» не подходит к «$2».",
    "pt-br": "O parêntese «$1» não combina com «$2».",
  },
  {
    pattern: /^unmatched '(.)'/,
    ru: "Лишняя скобка «$1»: у неё нет пары.",
    "pt-br": "Parêntese «$1» sobrando: ele não tem par.",
  },
  {
    pattern: /^expected an indented block/,
    ru: "После этой строки нужен отступ: 4 пробела в начале следующей строки.",
    "pt-br": "Depois desta linha precisa de recuo: 4 espaços no começo da próxima.",
  },
  {
    pattern: /^unexpected indent/,
    ru: "Лишний отступ в начале строки.",
    "pt-br": "Recuo sobrando no começo da linha.",
  },
  {
    pattern: /^unindent does not match/,
    ru: "Отступ не совпадает со строками выше.",
    "pt-br": "O recuo não combina com as linhas de cima.",
  },
  {
    pattern: /Perhaps you forgot a comma/,
    ru: "Похоже, здесь пропущена запятая.",
    "pt-br": "Parece que falta uma vírgula aqui.",
  },
  {
    pattern: /Maybe you meant '==' or ':=' instead of '='/,
    ru: "Чтобы сравнить, пиши «==», а не «=».",
    "pt-br": "Para comparar, use «==», não «=».",
  },
  {
    pattern: /^Missing parentheses in call to '([^']+)'/,
    ru: "Нужны скобки: $1(...).",
    "pt-br": "Faltam parênteses: $1(...).",
  },
  {
    pattern: /^'return' outside function/,
    ru: "return можно писать только внутри функции (def).",
    "pt-br": "return só pode ficar dentro de uma função (def).",
  },
  {
    pattern: /^'(break|continue)' (?:outside loop|not properly in loop)/,
    ru: "$1 можно писать только внутри цикла.",
    "pt-br": "$1 só pode ficar dentro de um laço.",
  },
  {
    pattern: /^cannot assign to/,
    ru: "Сюда нельзя сохранить значение: слева от «=» должно быть имя переменной.",
    "pt-br": "Não dá para guardar um valor aqui: à esquerda do «=» deve ter o nome de uma variável.",
  },
  {
    pattern: /^invalid character '(.)'/,
    ru: "Символ «$1» в коде не годится: может, кавычка «ёлочка» или длинное тире?",
    "pt-br": "O caractere «$1» não vale no código: talvez aspas tipográficas ou um travessão?",
  },
  {
    pattern: /^invalid decimal literal/,
    ru: "Имя не может начинаться с цифры.",
    "pt-br": "Um nome não pode começar com número.",
  },
  {
    pattern: /^invalid syntax/,
    ru: "Python не понимает эту строку: проверь скобки, кавычки и знаки.",
    "pt-br": "O Python não entende esta linha: confira parênteses, aspas e sinais.",
  },
]);

/** The other texts; {name}, {suggestion}, {where}, {module}, {message} are filled in. */
const TEXT: Record<
  Locale,
  {
    syntax: string;
    inMc: string;
    inMcModule: string;
    unknownName: string;
    didYouMean: string;
    unknownMember: string;
  }
> = Object.freeze({
  ru: {
    syntax: "Python не может прочитать эту строку: {message}",
    inMc: "«{name}» есть в mc: пиши {where} или добавь в начало файла from {module} import {name}.",
    inMcModule: "«{name}» — это модуль mc: пиши {where}.",
    unknownName: "Имя «{name}» нигде не задано: опечатка или переменная без значения?",
    didYouMean: "Может быть, «{suggestion}»?",
    unknownMember: "В {where} нет «{name}».",
  },
  "pt-br": {
    syntax: "O Python não consegue ler esta linha: {message}",
    inMc: "«{name}» está em mc: escreva {where} ou coloque no começo do arquivo from {module} import {name}.",
    inMcModule: "«{name}» é um módulo de mc: escreva {where}.",
    unknownName: "O nome «{name}» não foi definido em lugar nenhum: erro de digitação ou variável sem valor?",
    didYouMean: "Será «{suggestion}»?",
    unknownMember: "Em {where} não existe «{name}».",
  },
});

/** What to tell the student about a mistake, in their language. */
export function explain(mistake: Mistake, locale: Locale): string {
  const text = TEXT[locale];
  const fill = (template: string, extra: Record<string, string> = {}): string =>
    template.replace(/\{(\w+)\}/g, (_, key: string) =>
      String({ ...mistake, ...extra }[key as keyof Mistake] ?? ""),
    );
  if (mistake.kind === "syntax") {
    for (const entry of SYNTAX) {
      const match = entry.pattern.exec(mistake.message);
      if (match) {
        return entry[locale].replace(/\$(\d)/g, (_, group: string) => match[Number(group)] ?? "");
      }
    }
    return fill(text.syntax);
  }
  if (mistake.kind === "unknown_member") {
    return [fill(text.unknownMember), mistake.suggestion && fill(text.didYouMean)].filter(Boolean).join(" ");
  }
  if (mistake.where) {
    const parts = mistake.where.split(".");
    return parts.length === 2
      ? fill(text.inMcModule)
      : fill(text.inMc, { module: parts.slice(0, -1).join(".") });
  }
  return mistake.suggestion ? `${fill(text.unknownName)} ${fill(text.didYouMean)}` : fill(text.unknownName);
}

/**
 * A Monaco marker for a mistake.
 * @param severity monaco.MarkerSeverity
 */
export function toMarker(mistake: Mistake, locale: Locale, severity: { Error: number; Warning: number }) {
  return {
    startLineNumber: mistake.line,
    startColumn: mistake.column,
    endLineNumber: mistake.end_line,
    endColumn: mistake.end_column,
    message: explain(mistake, locale),
    severity: mistake.kind === "syntax" ? severity.Error : severity.Warning,
    source: mistake.kind === "syntax" ? "Python" : "mc",
  };
}

/**
 * Checks the open file after each pause in typing and when another file is opened.
 * Without Jedi's worker there are no markers; a stale or late answer leaves the old ones.
 * @param monaco The global `monaco`.
 * @param editor The editor instance.
 * @param options.delay ms after the last edit.
 */
export function watchMistakes(
  monaco: typeof import("monaco-editor/editor/editor.api.js"),
  editor: monaco.editor.IStandaloneCodeEditor,
  {
    jedi,
    locale,
    delay = CHECK_DELAY_MS,
  }: {
    jedi: Pick<LangClient, "isReady" | "ask" | "whenReady">;
    locale: Locale;
    delay?: number;
  },
): { dispose(): void } {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let asked = 0;

  async function checkNow(): Promise<void> {
    const model = editor.getModel();
    if (!model || !jedi.isReady()) {
      return;
    }
    const version = ++asked;
    const value = model.getValue();
    const found = (await jedi.ask("check", {
      source: value,
      path: model.uri.path.split("/").pop(),
      line: 1,
      column: 1,
    })) as Mistake[] | null;
    // Another check was asked meanwhile, the file was switched or typed in: this answer is old
    if (found === null || version !== asked || editor.getModel() !== model || model.getValue() !== value) {
      return;
    }
    monaco.editor.setModelMarkers(
      model,
      MARKER_OWNER,
      found.map((mistake) => toMarker(mistake, locale, monaco.MarkerSeverity)),
    );
  }

  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void checkNow(), delay);
  };
  const subscriptions = [editor.onDidChangeModelContent(schedule), editor.onDidChangeModel(schedule)];
  void jedi.whenReady().then((ready) => {
    if (ready) {
      void checkNow();
    }
  });

  return {
    dispose() {
      clearTimeout(timer);
      subscriptions.forEach((subscription) => subscription.dispose());
    },
  };
}
