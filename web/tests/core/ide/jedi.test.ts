// @vitest-environment node
// Jedi's layer of the IDE hints, without Pyodide: the language worker's queue, the page's client
// over a fake worker, Jedi's answers as the IDE's, and the Monaco providers choosing a layer.
// Jedi itself is tested in tests/test_mcide_hints.py.

import assert from "node:assert/strict";
import type * as monaco from "monaco-editor";
import { test } from "vitest";

import "./mc-api-fixture.ts";
import { registerHints } from "../../../src/core/ide/hints.ts";
import {
  describedTexts,
  fromJedi,
  hoverFromJedi,
  mergeNames,
  signatureFromJedi,
} from "../../../src/core/ide/jedi-hints.ts";
import { startLangClient } from "../../../src/core/ide/lang-client.ts";
import { suggest } from "../../../src/core/ide/completion.ts";
import { FromLangWorker, ToLangWorker } from "../../../src/core/protocol.ts";
import { pickLatest } from "../../../src/core/worker/lang-queue.ts";

const ask = (id: number, method: string) => ({ type: ToLangWorker.ASK, id, method, args: {} });

test("the queue: newest files, newest question of each method, the rest is stale", () => {
  const files1 = { type: ToLangWorker.FILES, files: { "main.py": "a" } };
  const files2 = { type: ToLangWorker.FILES, files: { "main.py": "ab" } };
  const picked = pickLatest([ask(1, "complete"), files1, ask(2, "hover"), ask(3, "complete"), files2]);
  assert.deepEqual(picked.files, { "main.py": "ab" });
  assert.deepEqual(
    picked.asks.map((message) => message.id),
    [2, 3],
  );
  assert.deepEqual(
    picked.stale.map((message) => message.id),
    [1],
  );
  assert.deepEqual(pickLatest([]), { files: null, asks: [], stale: [] });
});

/** A worker that records what the page sends and answers when the test says so. */
function fakeWorker() {
  const worker = {
    sent: [] as SentMessage[],
    terminated: false,
    onmessage: (() => {}) as (event: { data: unknown }) => void,
    postMessage(message: SentMessage) {
      worker.sent.push(message);
    },
    terminate() {
      worker.terminated = true;
    },
    reply(data: object) {
      worker.onmessage({ data });
    },
    asks: () => worker.sent.filter((message) => message.type === ToLangWorker.ASK),
  };
  return worker;
}

/** What the page posts to the language worker. */
interface SentMessage {
  type: string;
  id?: number;
  method?: string;
  args?: unknown;
  files?: Record<string, string>;
}

/** The client takes a Worker; the fake has what it uses. */
const asWorker = (worker: ReturnType<typeof fakeWorker>) => () => worker as unknown as Worker;

test("the client: null until READY, answers by id, files sent once ready", async () => {
  const worker = fakeWorker();
  const client = startLangClient({ createWorker: asWorker(worker), timeout: 1000, filesDelay: 0 });
  assert.equal(worker.sent[0]!.type, ToLangWorker.INIT);
  assert.equal(client.isReady(), false);
  assert.equal(await client.ask("complete", {}), null, "not ready: the static hints answer");

  client.setFiles({ "main.py": "x = 1" });
  worker.reply({ type: FromLangWorker.READY });
  assert.ok(client.isReady());
  assert.deepEqual(worker.sent.at(-1), { type: ToLangWorker.FILES, files: { "main.py": "x = 1" } });

  const first = client.ask("complete", { line: 1 });
  const second = client.ask("hover", { line: 2 });
  const [a, b] = worker.asks() as [SentMessage, SentMessage];
  assert.deepEqual([a.method, a.args], ["complete", { line: 1 }]);
  worker.reply({ type: FromLangWorker.ANSWER, id: b.id, result: { name: "x" } });
  worker.reply({ type: FromLangWorker.ANSWER, id: a.id, result: [] });
  assert.deepEqual(await first, []);
  assert.deepEqual(await second, { name: "x" });
  client.dispose();
  assert.ok(worker.terminated);
});

test("the client: a late answer is null, files go before a question", async () => {
  const worker = fakeWorker();
  const client = startLangClient({ createWorker: asWorker(worker), timeout: 10, filesDelay: 10_000 });
  worker.reply({ type: FromLangWorker.READY });
  client.setFiles({ "main.py": "", "house.py": "ROOF = 1" });
  const answer = client.ask("complete", {});
  const types = worker.sent.map((message) => message.type);
  assert.deepEqual(types.slice(-2), [ToLangWorker.FILES, ToLangWorker.ASK], "files are not left behind");
  assert.equal(await answer, null);
  worker.reply({ type: FromLangWorker.ANSWER, id: worker.asks()[0]!.id, result: [] }); // too late: ignored
  client.dispose();
});

test("the client: FAILED keeps the static hints", async () => {
  const worker = fakeWorker();
  const warn = console.warn;
  console.warn = () => {};
  try {
    const client = startLangClient({ createWorker: asWorker(worker) });
    worker.reply({ type: FromLangWorker.FAILED, error: "no jedi" });
    assert.equal(client.isReady(), false);
    assert.equal(await client.ask("complete", {}), null);
    client.dispose();
  } finally {
    console.warn = warn;
  }
});

const jediItem = (
  name: string,
  type: string,
  fullName: string | null,
  module: string | null = "__main__",
) => ({ name, type, full_name: fullName, module });

test("Jedi's completions: known names keep the student's language, the rest are described later", () => {
  const items = fromJedi(
    [
      jediItem("upper", "function", "builtins.str.upper", "builtins"),
      jediItem("teleport", "function", "mc.player.teleport", "mc.player"),
      jediItem("height", "statement", "house.Tower.height", "house"),
      jediItem("__class__", "property", "builtins.object.__class__", "builtins"),
    ],
    "ru",
  );
  assert.deepEqual(
    items.map((item) => [item.label, item.kind]),
    [
      ["upper", "function"],
      ["teleport", "function"],
      ["height", "variable"],
      ["__class__", "field"],
    ],
  );
  assert.equal(items[0]!.describe, true);
  assert.equal(items[1]!.describe, undefined);
  assert.equal(items[1]!.detail, "teleport(x, y, z)");
  assert.match(items[1]!.documentation!, /Переносит твоего игрока/);
  assert.ok(items[3]!.sortText > items[0]!.sortText, "dunder names last");
});

test("Jedi's names on a bare word replace the files' words; rare builtins go last", () => {
  const before = "tower = 1\nto";
  const staticItems = suggest(before, "ru", [], { words: false });
  const merged = mergeNames(
    staticItems,
    [
      jediItem("tower", "statement", "__main__.tower"),
      jediItem("print", "function", "builtins.print", "builtins"),
      jediItem("ArithmeticError", "class", "builtins.ArithmeticError", "builtins"),
      jediItem("for", "keyword", null, null),
    ],
    "ru",
  );
  const labels = merged.map((item) => item.label);
  assert.equal(labels.filter((label) => label === "print").length, 1, "print stays the static one");
  assert.equal(
    labels.filter((label) => label === "for").length,
    staticItems.filter((item) => item.label === "for").length,
    "keywords come from the static layer",
  );
  const tower = merged.find((item) => item.label === "tower")!;
  const rare = merged.find((item) => item.label === "ArithmeticError")!;
  const keyword = merged.find((item) => item.label === "while")!;
  assert.ok(tower.sortText < keyword.sortText && keyword.sortText < rare.sortText);
  assert.equal(merged.find((item) => item.label === "print")!.documentation, "Печатает значения в консоль.");
});

test("Jedi's signatures, hovers and descriptions", () => {
  const signature = signatureFromJedi(
    {
      label: "build(width: int, height: int=3) -> None",
      params: [
        [6, 16],
        [18, 31],
      ],
      active: 1,
      doc: "Build a house.",
      full_name: "house.build",
    },
    "ru",
  );
  assert.deepEqual(signature.params, [{ label: [6, 16] }, { label: [18, 31] }]);
  assert.equal(signature.activeParam, 1);
  assert.equal(signature.documentation, "Build a house.");
  assert.equal(
    signatureFromJedi({ label: "f()", params: [], active: -1, doc: "", full_name: null }, "ru").activeParam,
    0,
  );
  assert.match(
    signatureFromJedi(
      { label: "p(x)", params: [[2, 3]], active: 0, doc: "", full_name: "mc.world.place" },
      "pt-br",
    ).documentation!,
    /Coloca um bloco/,
  );

  assert.equal(
    hoverFromJedi(
      {
        name: "build",
        type: "function",
        full_name: "house.build",
        signature: "build(width: int) -> None",
        doc: "Build a house.",
      },
      "ru",
    ),
    "```python\nbuild(width: int) -> None\n```\n\nBuild a house.",
  );
  assert.match(
    hoverFromJedi(
      { name: "place", type: "function", full_name: "mc.world.place", signature: "x", doc: "" },
      "ru",
    )!,
    /Ставит блок/,
  );
  assert.equal(
    hoverFromJedi({ name: "x", type: "statement", full_name: "__main__.x", signature: null, doc: "" }, "ru"),
    null,
  );
  assert.equal(hoverFromJedi(null, "ru"), null);

  assert.deepEqual(describedTexts({ signature: "f(a)", doc: "Does f." }), {
    detail: "f(a)",
    documentation: "Does f.",
  });
  assert.deepEqual(describedTexts({ signature: null, doc: "" }), {});
  assert.deepEqual(describedTexts(null), {});
});

type Position = { lineNumber: number; column: number };
type FakeModel = ReturnType<typeof lineModel>;

/** What the fake Monaco's providers are called with and return. */
interface FakeItem {
  label: string;
  documentation?: { value: string; isTrusted: boolean };
}
interface FakeProviders {
  completion: {
    provideCompletionItems(model: FakeModel, position: Position): Promise<{ suggestions: FakeItem[] }>;
    resolveCompletionItem(
      item: FakeItem,
    ): Promise<{ detail?: string; documentation: FakeItem["documentation"] }>;
  };
  signature: {
    provideSignatureHelp(
      model: FakeModel,
      position: Position,
    ): Promise<{ value: { signatures: { label: string }[] } } | null>;
  };
  hover: {
    provideHover(model: FakeModel, position: Position): Promise<{ contents: { value: string }[] } | null>;
  };
}

/** Monaco with recording providers, the hints registered over a fake Jedi. */
function setUp(answers: Record<string, unknown>) {
  const providers = {} as FakeProviders;
  const asked: [string, unknown][] = [];
  const register = (kind: keyof FakeProviders) => (_language: string, provider: unknown) => {
    (providers as unknown as Record<string, unknown>)[kind] = provider;
    return { dispose() {} };
  };
  const fakeMonaco = {
    languages: {
      CompletionItemKind: {
        Function: 1,
        Class: 2,
        Field: 3,
        Method: 4,
        Variable: 5,
        Keyword: 6,
        Snippet: 7,
        EnumMember: 8,
        Module: 9,
      },
      CompletionItemInsertTextRule: { InsertAsSnippet: 4 },
      registerCompletionItemProvider: register("completion"),
      registerSignatureHelpProvider: register("signature"),
      registerHoverProvider: register("hover"),
    },
  };
  const jedi = {
    isReady: () => true,
    ask: async (method: string, args: object) => {
      asked.push([method, args]);
      return answers[method] ?? null;
    },
  };
  registerHints(fakeMonaco as unknown as typeof monaco, { locale: "ru", sources: () => [], jedi });
  return { providers, asked };
}

/** A one-line Monaco model named main.py; the cursor goes at the end. */
function lineModel(text: string) {
  return {
    uri: { path: "/main.py" },
    getValue: () => text,
    getValueInRange: (range: { endColumn: number }) => text.slice(0, range.endColumn - 1),
    getWordUntilPosition: (position: Position) => {
      const word = /\w*$/.exec(text.slice(0, position.column - 1))![0];
      return { word, startColumn: position.column - word.length, endColumn: position.column };
    },
    getWordAtPosition: (position: Position) => {
      const start = /\w*$/.exec(text.slice(0, position.column - 1))![0].length;
      const end = /^\w*/.exec(text.slice(position.column - 1))![0].length;
      const word = text.slice(position.column - 1 - start, position.column - 1 + end);
      return word ? { word, startColumn: position.column - start, endColumn: position.column + end } : null;
    },
  };
}

const at = (text: string): [FakeModel, Position] => [
  lineModel(text),
  { lineNumber: 1, column: text.length + 1 },
];

test("providers: Jedi after a dot, the static layer for the mc tree and in strings", async () => {
  const { providers, asked } = setUp({
    complete: [jediItem("upper", "function", "builtins.str.upper", "builtins")],
    describe: { signature: "upper() -> str", doc: "Return a copy in upper case." },
  });
  const { suggestions } = await providers.completion.provideCompletionItems(...at("'abc'.up"));
  assert.deepEqual(
    suggestions.map((item) => item.label),
    ["upper"],
  );
  assert.deepEqual(asked[0], ["complete", { source: "'abc'.up", path: "main.py", line: 1, column: 9 }]);

  const resolved = await providers.completion.resolveCompletionItem(suggestions[0]!);
  assert.equal(resolved.detail, "upper() -> str");
  assert.equal(resolved.documentation!.value, "Return a copy in upper case.");
  assert.equal(resolved.documentation!.isTrusted, false);
  assert.deepEqual(asked[1], [
    "describe",
    { source: "'abc'.up", path: "main.py", line: 1, column: 9, name: "upper" },
  ]);

  asked.length = 0;
  const mc = await providers.completion.provideCompletionItems(...at("mc.world."));
  assert.deepEqual(
    mc.suggestions.map((item) => item.label),
    suggest("mc.world.", "ru").map((item) => item.label),
  );
  assert.ok(mc.suggestions.some((item) => item.label === "place"));
  await providers.completion.provideCompletionItems(...at('mc.place(1, 2, 3, "a", "'));
  await providers.completion.provideCompletionItems(...at("# x."));
  assert.deepEqual(asked, [], "the static layer knows these");
});

test("providers: no answer from Jedi keeps the static menu", async () => {
  const { providers } = setUp({});
  const { suggestions } = await providers.completion.provideCompletionItems(...at("pr"));
  assert.ok(suggestions.some((item) => item.label === "print"));
  assert.deepEqual((await providers.completion.provideCompletionItems(...at("wall."))).suggestions, []);
});

test("providers: signatures and hovers ask Jedi only when the static layer has none", async () => {
  const { providers, asked } = setUp({
    signatures: {
      label: "build(width)",
      params: [[6, 11]],
      active: 0,
      doc: "Build.",
      full_name: "house.build",
    },
    hover: {
      name: "build",
      type: "function",
      full_name: "house.build",
      signature: "build(width)",
      doc: "Build.",
    },
  });
  const own = (await providers.signature.provideSignatureHelp(...at("build(")))!;
  assert.equal(own.value.signatures[0]!.label, "build(width)");
  const mc = (await providers.signature.provideSignatureHelp(...at("mc.teleport(")))!;
  assert.equal(mc.value.signatures[0]!.label, "teleport(x, y, z)");
  assert.deepEqual(
    asked.map(([method]) => method),
    ["signatures"],
  );

  const [model] = at("build(1)");
  const hover = (await providers.hover.provideHover(model, { lineNumber: 1, column: 3 }))!;
  assert.match(hover.contents[0]!.value, /Build\./);
  assert.deepEqual(asked.at(-1)![1], { source: "build(1)", path: "main.py", line: 1, column: 3 });
});
