// Mistakes found before a run as underlines: the texts in each language, the markers, and the
// watcher over a fake editor and a fake Jedi. The check itself is tested in tests/test_mcide_check.py.

import assert from "node:assert/strict";
import type * as monaco from "monaco-editor";
import { test } from "vitest";

import type { Mistake } from "../../../src/core/ide/diagnostics.ts";
import { MARKER_OWNER, explain, toMarker, watchMistakes } from "../../../src/core/ide/diagnostics.ts";
import { LOCALES } from "../../../src/core/shared/locale.ts";

const mistake = (fields: Partial<Mistake>): Mistake => ({
  kind: "unknown_name",
  line: 1,
  column: 1,
  end_line: 1,
  end_column: 2,
  message: "",
  name: null,
  suggestion: null,
  where: null,
  ...fields,
});
const syntax = (message: string): Mistake => mistake({ kind: "syntax", message });

/** Messages of CPython 3.14 (the one in Pyodide) for common slips. */
const PYTHON_MESSAGES = [
  "expected ':'",
  "unterminated string literal (detected at line 1)",
  "unterminated triple-quoted string literal (detected at line 3)",
  "'(' was never closed",
  "closing parenthesis ')' does not match opening parenthesis '['",
  "unmatched ']'",
  "expected an indented block after function definition on line 1",
  "unexpected indent",
  "unindent does not match any outer indentation level",
  "invalid syntax. Perhaps you forgot a comma?",
  "invalid syntax. Maybe you meant '==' or ':=' instead of '='?",
  "Missing parentheses in call to 'print'. Did you mean print(...)?",
  "'return' outside function",
  "'break' outside loop",
  "'continue' not properly in loop",
  "cannot assign to function call here. Maybe you meant '==' instead of '='?",
  "invalid character '«' (U+00AB)",
  "invalid decimal literal",
  "invalid syntax",
];

test("every common syntax message has a text of its own in every language", () => {
  for (const locale of LOCALES) {
    const fallback = explain(syntax("something new"), locale);
    for (const message of PYTHON_MESSAGES) {
      const text = explain(syntax(message), locale);
      assert.notEqual(text, explain(syntax(message), locale === "ru" ? "pt-br" : "ru"), message);
      assert.ok(!text.includes(message), `${locale}: "${message}" is not explained`);
      assert.ok(!/\$\d/.test(text), `${locale}: a group is left in "${text}"`);
    }
    assert.ok(fallback.endsWith("something new"), "an unknown message is shown as Python wrote it");
  }
  assert.equal(explain(syntax("'(' was never closed"), "ru"), "Скобка «(» не закрыта.");
  assert.equal(
    explain(syntax("Missing parentheses in call to 'print'. Did you mean print(...)?"), "pt-br"),
    "Faltam parênteses: print(...).",
  );
  assert.equal(explain(syntax("'break' outside loop"), "ru"), "break можно писать только внутри цикла.");
});

test("unknown names: a typo, an mc name without mc., a missing member", () => {
  assert.equal(
    explain(mistake({ name: "heigth", suggestion: "height" }), "ru"),
    "Имя «heigth» нигде не задано: опечатка или переменная без значения? Может быть, «height»?",
  );
  assert.equal(
    explain(mistake({ name: "xyzzy" }), "ru"),
    "Имя «xyzzy» нигде не задано: опечатка или переменная без значения?",
  );
  assert.equal(
    explain(mistake({ name: "place", where: "mc.world.place" }), "ru"),
    "«place» есть в mc: пиши mc.world.place или добавь в начало файла from mc.world import place.",
  );
  assert.equal(
    explain(mistake({ name: "world", where: "mc.world" }), "pt-br"),
    "«world» é um módulo de mc: escreva mc.world.",
  );
  assert.equal(
    explain(mistake({ kind: "unknown_member", name: "plase", suggestion: "place", where: "mc.world" }), "ru"),
    "В mc.world нет «plase». Может быть, «place»?",
  );
  assert.equal(
    explain(mistake({ kind: "unknown_member", name: "nope", where: "mc" }), "pt-br"),
    "Em mc não existe «nope».",
  );
});

test("markers: red for syntax, yellow for names, at the mistake's place", () => {
  const severity = { Error: 8, Warning: 4 };
  const red = toMarker(
    mistake({ kind: "syntax", message: "expected ':'", line: 2, column: 10, end_line: 2, end_column: 11 }),
    "ru",
    severity,
  );
  assert.deepEqual(red, {
    startLineNumber: 2,
    startColumn: 10,
    endLineNumber: 2,
    endColumn: 11,
    message: "Здесь нужно двоеточие «:» в конце строки.",
    severity: 8,
    source: "Python",
  });
  assert.equal(toMarker(mistake({ name: "x" }), "ru", severity).severity, 4);
});

/** An editor with one model at a time, whose text the test changes; events fire on demand. */
interface FakeModel {
  value: string;
  uri: { path: string };
  getValue(): string;
}

function fakeEditor(text: string) {
  const listeners: { content: (() => void)[]; model: (() => void)[] } = { content: [], model: [] };
  const model = (value: string, name = "main.py"): FakeModel => ({
    value,
    uri: { path: `/${name}` },
    getValue() {
      return this.value;
    },
  });
  const editor = {
    current: model(text),
    getModel: () => editor.current,
    onDidChangeModelContent: (listener: () => void) => (listeners.content.push(listener), { dispose() {} }),
    onDidChangeModel: (listener: () => void) => (listeners.model.push(listener), { dispose() {} }),
    type(value: string) {
      editor.current.value = value;
      listeners.content.forEach((listener) => listener());
    },
    open(value: string, name?: string) {
      editor.current = model(value, name);
      listeners.model.forEach((listener) => listener());
    },
  };
  return Object.assign(editor, { asEditor: editor as unknown as monaco.editor.IStandaloneCodeEditor });
}

function fakeMonaco() {
  const markers = new Map<unknown, unknown[]>();
  const fake = {
    markers,
    MarkerSeverity: { Error: 8, Warning: 4 },
    editor: {
      setModelMarkers(model: unknown, owner: string, list: unknown[]) {
        assert.equal(owner, MARKER_OWNER);
        markers.set(model, list);
      },
    },
  };
  return { ...fake, asMonaco: fake as unknown as typeof monaco };
}

const tick = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

test("the watcher: checks once Jedi is ready, after a pause in typing, and on another file", async () => {
  const editor = fakeEditor("pirnt(1)");
  const monaco = fakeMonaco();
  const asked: unknown[][] = [];
  let answer = [mistake({ name: "pirnt", suggestion: "print" })];
  const jedi = {
    isReady: () => true,
    whenReady: async () => true,
    ask: async (method: string, args: object) => {
      const { source, path } = args as { source: string; path: string };
      asked.push([method, source, path]);
      return answer;
    },
  };
  const watcher = watchMistakes(monaco.asMonaco, editor.asEditor, { jedi, locale: "ru", delay: 1 });
  await tick();
  assert.deepEqual(asked, [["check", "pirnt(1)", "main.py"]]);
  assert.match(
    (monaco.markers.get(editor.current)?.[0] as { message: string }).message,
    /Может быть, «print»\?/,
  );

  answer = [];
  editor.type("print(1)");
  editor.type("print(12)"); // one check after the pause, not one per key
  await tick();
  assert.deepEqual(asked.slice(1), [["check", "print(12)", "main.py"]]);
  assert.deepEqual(monaco.markers.get(editor.current), []);

  editor.open("x", "house.py");
  await tick();
  assert.deepEqual(asked.at(-1), ["check", "x", "house.py"]);
  watcher.dispose();
});

test("the watcher: an answer for older text, or no answer, keeps the markers", async () => {
  const editor = fakeEditor("a");
  const monaco = fakeMonaco();
  let release: (value: unknown) => void = () => {};
  const jedi = {
    isReady: () => true,
    whenReady: async () => true,
    ask: () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  };
  watchMistakes(monaco.asMonaco, editor.asEditor, { jedi, locale: "ru", delay: 1 });
  await tick();
  editor.current.value = "ab"; // typed while Jedi was thinking
  release([mistake({ name: "a" })]);
  await tick();
  assert.equal(monaco.markers.size, 0, "the answer was about older text");

  const silent = { isReady: () => true, whenReady: async () => true, ask: async () => null };
  watchMistakes(monaco.asMonaco, fakeEditor("b").asEditor, { jedi: silent, locale: "ru", delay: 1 });
  await tick();
  assert.equal(monaco.markers.size, 0);

  const notReady = {
    isReady: () => false,
    whenReady: async () => false,
    ask: async () => assert.fail("not asked"),
  };
  watchMistakes(monaco.asMonaco, fakeEditor("c").asEditor, { jedi: notReady, locale: "ru", delay: 1 });
  await tick();
});
