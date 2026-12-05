// @vitest-environment node
// Static hints of the Python IDE (static/js/ide/): texts for every mc name, what the code before
// the cursor means, the menu, signatures, hovers, and the Monaco providers over a fake Monaco.

import assert from "node:assert/strict";
import type * as monaco from "monaco-editor";
import { onTestFinished, test } from "vitest";

import { MC_API, buildMcApi } from "./mc-api-fixture.ts";
import {
  analyze,
  documentWords,
  hoverAt,
  hoverFor,
  signatureAt,
  staticKnows,
  suggest,
  useMcApi as registerMcApi,
} from "../../../src/core/ide/completion.ts";
import { registerHints } from "../../../src/core/ide/hints.ts";
import { NO_MC_API } from "../../../src/core/ide/mc-api.ts";
import {
  BUILTIN_DOCS,
  BUILTIN_SIGNATURES,
  MC_DOCS,
  MC_MODULE_DOCS,
  SNIPPETS,
  SNIPPET_DOCS,
} from "../../../src/core/ide/mc-docs.ts";
import { LOCALES } from "../../../src/core/shared/locale.ts";

const { functions: MC_FUNCTIONS, classes: MC_CLASSES } = MC_API;

const labels = (items: { label: string }[]) => items.map((item) => item.label);

// Not needed for the hints to work (the docstrings stand in), but a child should read their own language
test("every mc name, argument and class member has a text in every language", () => {
  for (const locale of LOCALES) {
    const docs = MC_DOCS[locale];
    const names = [...MC_FUNCTIONS, ...MC_CLASSES].map((item) => item.name);
    assert.deepEqual(Object.keys(docs).sort(), [...names].sort(), `${locale}: names`);
    for (const item of [...MC_FUNCTIONS, ...MC_CLASSES]) {
      assert.ok(docs[item.name]!.summary.trim(), `${locale}.${item.name}`);
      for (const param of item.params) {
        assert.ok(docs[item.name]!.params?.[param.name]?.trim(), `${locale}.${item.name}(${param.name})`);
      }
    }
    for (const cls of MC_CLASSES) {
      for (const member of [...cls.attributes, ...cls.methods]) {
        assert.ok(docs[cls.name]!.members?.[member.name]?.trim(), `${locale}.${cls.name}.${member.name}`);
      }
    }
    assert.deepEqual(
      Object.keys(BUILTIN_DOCS[locale]).sort(),
      Object.keys(BUILTIN_SIGNATURES).sort(),
      locale,
    );
    assert.deepEqual(Object.keys(SNIPPET_DOCS[locale]).sort(), Object.keys(SNIPPETS).sort(), locale);
    const modules = new Set([...MC_FUNCTIONS, ...MC_CLASSES].map((item) => item.module));
    assert.deepEqual(
      Object.keys(MC_MODULE_DOCS[locale]).sort(),
      ["mc", ...modules].sort(),
      `${locale}: modules`,
    );
  }
});

test("the code before the cursor: name, member, string, comment, call", () => {
  assert.deepEqual(analyze("x = 1\npr"), { kind: "name", prefix: "pr", object: null, call: null });
  assert.equal(analyze("mc.pl").object, "mc");
  assert.equal(analyze("mc.pl").prefix, "pl");
  assert.equal(analyze("# place(").kind, "comment");
  assert.equal(analyze('s = "# not a comment"\npr').kind, "name");
  assert.equal(analyze('print("a').kind, "string");
  assert.equal(analyze('print("""\nplace(').kind, "string", "triple quotes span lines");
  assert.equal(analyze('print(f"{x}", ').call!.argIndex, 1);
  // A dot after a call: the type is Jedi's job, the static layer offers nothing
  assert.deepEqual(analyze("get_player_pos().").object, null);
  assert.equal(analyze("get_player_pos().").kind, "member");
  assert.equal(analyze("размер = 5\nразм").prefix, "разм", "Cyrillic names");
});

test("the call around the cursor: argument index, keyword, nesting", () => {
  assert.deepEqual(analyze("place(1, 2, ").call, { name: "place", object: null, argIndex: 2, keyword: null });
  assert.equal(analyze('place(1, 2, 3, "a", mode=').call!.keyword, "mode");
  assert.equal(analyze("place(1, f(2, 3), ").call!.argIndex, 2, "inner call is closed");
  assert.equal(analyze("place(x[1, 2], ").call!.argIndex, 1, "commas in brackets do not count");
  assert.equal(analyze('place(1, "a, b", ').call!.argIndex, 2, "commas in strings do not count");
  assert.equal(analyze("mc.fill(").call!.object, "mc");
  assert.equal(analyze("place(x == 1, ").call!.keyword, null, "== is not a keyword argument");
  assert.equal(analyze("place(1)\n").call, null);
});

/** The worker imports mc alone: bare mc names need this line in the file. */
const STAR = "from mc import *\n";

test("bare mc names only once imported: the prelude runs `import mc` alone", () => {
  const bare = labels(suggest("pla", "ru"));
  assert.ok(bare.includes("mc"));
  assert.ok(!bare.includes("place"), "place is not imported");
  assert.equal(signatureAt("place(1, ", "ru"), null);
  assert.equal(hoverAt("", "place", "ru"), null);
  assert.deepEqual(suggest('place(1, 2, 3, "a", mode="', "ru"), []);

  const fromWorld = "from mc.world import place, fill as f\n";
  const items = labels(suggest(`${fromWorld}pla`, "ru"));
  assert.ok(items.includes("place") && items.includes("f"));
  assert.ok(!items.includes("fill") && !items.includes("teleport"), "only what was imported");
  assert.equal(signatureAt(`${fromWorld}f(1, 2, `, "ru")!.label.slice(0, 5), "fill(");
  assert.match(hoverAt(fromWorld, "f", "ru")!, /^```python\nfill\(/);
  assert.ok(labels(suggest("from mc.player import *\nte", "ru")).includes("teleport"));
  assert.ok(!labels(suggest("from mc.player import *\nte", "ru")).includes("place"));
  assert.ok(labels(suggest(`${STAR}te`, "ru")).includes("teleport"));
});

test("the menu: mc first, then the student's words, builtins, keywords, snippets", () => {
  const items = suggest(`${STAR}pr`, "ru", ["wall_height = 5\nprint(wall_height)"]);
  const place = items.find((item) => item.label === "place")!;
  assert.equal(place.detail, "place(x, y, z, block, mode=None, world=None)");
  assert.match(place.documentation!, /Ставит блок/);
  assert.match(place.documentation!, /`block` — какой блок/);
  assert.ok(labels(items).includes("print"));
  assert.ok(labels(items).includes("wall_height"));
  assert.ok(labels(items).includes("while"));
  assert.ok(items.some((item) => item.kind === "snippet" && item.label === "for"));
  const order = (label: string) => items.find((item) => item.label === label)!.sortText;
  assert.ok(order("place") < order("wall_height"));
  assert.ok(order("wall_height") < order("print"));
  assert.ok(order("print") < order("while"));
  assert.equal(
    new Set(labels(items.filter((item) => !item.isSnippet))).size,
    items.filter((item) => !item.isSnippet).length,
    "each name once",
  );
});

test("the menu after a dot and in strings", () => {
  assert.deepEqual(labels(suggest("Pos.", "ru")), ["x", "y", "z", "yaw", "pitch", "unpack"]);
  assert.deepEqual(labels(suggest("mc.errors.MinecraftError.", "pt-br")), ["code", "field"]);
  assert.deepEqual(suggest("wall.", "ru"), [], "a variable's type is unknown here");
  assert.deepEqual(labels(suggest('mc.world.place(1, 2, 3, "stone", "', "ru")), [
    "replace",
    "destroy",
    "keep",
  ]);
  assert.deepEqual(labels(suggest('mc.fill(0, 0, 0, 1, 1, 1, "glass", mode="ho', "ru")), [
    "replace",
    "destroy",
    "keep",
    "hollow",
    "outline",
  ]);
  assert.deepEqual(labels(suggest(`${STAR}place(1, 2, 3, "stone", "`, "ru")), ["replace", "destroy", "keep"]);
  assert.deepEqual(suggest('mc.place(1, 2, 3, "', "ru"), [], "block ids are not listed yet");
  assert.deepEqual(suggest("# pr", "ru"), []);
});

/** Functions of an mc submodule, from the manifest: the lists grow with every command. */
const functionsOf = (module: string) =>
  MC_FUNCTIONS.filter((item) => item.module === module)
    .map((item) => item.name)
    .sort();
/** Names of mc.world as the menu lists them: the manifest's functions (by area), then its classes (Entity). */
const WORLD = [...MC_FUNCTIONS, ...MC_CLASSES]
  .filter((item) => item.module === "world")
  .map((item) => item.name);
const PLAYER = functionsOf("player");
const MODULES = ["errors", "models", "player", "utils", "world"];

test("the module tree: submodules after `from mc.`, a submodule's names after it", () => {
  assert.deepEqual(labels(suggest("from mc.", "ru")), MODULES);
  assert.deepEqual(labels(suggest("from mc.wo", "ru")), MODULES);
  assert.deepEqual(labels(suggest("import os, mc.", "ru")), MODULES);
  assert.deepEqual(labels(suggest("from ", "ru")), ["mc"]);
  assert.equal(suggest("from mc.", "ru")[0]!.kind, "module");
  assert.deepEqual(labels(suggest("from mc.world import ", "ru")), WORLD);
  assert.deepEqual(labels(suggest("from mc.world import (place,\n    ", "ru")), WORLD);
  assert.deepEqual(labels(suggest("mc.world.", "ru")), WORLD);
  assert.ok(PLAYER.includes("teleport") && PLAYER.includes("get_player_pos"), PLAYER.join());
  assert.ok(WORLD.includes("place") && WORLD.includes("fill"), WORLD.join());
  assert.deepEqual(labels(suggest("mc.player.", "ru")), PLAYER);
  assert.deepEqual(labels(suggest("mc.models.Pos.", "ru")), ["x", "y", "z", "yaw", "pitch", "unpack"]);
  assert.deepEqual(suggest("mc.nothing.", "ru"), []);
  assert.deepEqual(suggest("world.", "ru"), [], "world is not imported");
  // mc/__init__.py imports every name, so mc.fill is right too: submodules first, then names
  const mc = labels(suggest("mc.", "ru"));
  assert.deepEqual(mc.slice(0, MODULES.length), MODULES);
  assert.deepEqual(
    mc.slice(MODULES.length).sort(),
    [...MC_FUNCTIONS, ...MC_CLASSES].map((i) => i.name).sort(),
  );
  assert.deepEqual(labels(suggest("from mc import ", "ru")), mc);
});

test("the student's names for mc modules", () => {
  assert.deepEqual(labels(suggest("from mc import world as w\nw.", "ru")), WORLD);
  assert.deepEqual(labels(suggest("from mc import place, world\nworld.", "ru")), WORLD);
  assert.deepEqual(labels(suggest("import mc.world as w\nw.", "ru")), WORLD);
  assert.deepEqual(labels(suggest("import mc as m\nm.player.", "ru")), PLAYER);
  assert.equal(signatureAt("mc.world.place(1, ", "ru")!.activeParam, 1);
  assert.equal(signatureAt("import mc.world as w\nw.fill(1, 2, ", "ru")!.activeParam, 2);
  assert.equal(signatureAt("mc.player.place(", "ru"), null, "place is not in player");
  assert.match(hoverAt("mc.", "world", "ru")!, /Мир: блоки/);
  assert.match(hoverAt("mc.world.", "place", "ru")!, /Ставит блок/);
  assert.equal(hoverAt("mc.player.", "place", "ru"), null);
  assert.equal(hoverAt("wall.", "place", "ru"), null);
  assert.match(hoverAt("from mc.world import ", "fill", "ru")!, /^```python\nfill\(/);
  assert.match(hoverAt("from ", "mc", "pt-br")!, /Módulo do Minecraft/);
});

test("the signature in a call: the argument being typed is marked", () => {
  const hint = signatureAt("mc.world.spawn_entity(1, ", "ru")!;
  assert.equal(hint.label, "spawn_entity(x, y, z, entity, name=None, world=None) -> Entity");
  assert.deepEqual(
    hint.params.map((param) => hint.label.slice(...param.label)),
    ["x", "y", "z", "entity", "name=None", "world=None"],
  );
  assert.equal(hint.activeParam, 1);
  assert.equal(hint.params[1]!.documentation, "высота y");
  assert.equal(signatureAt('mc.place(1, 2, 3, "a", world=', "ru")!.activeParam, 5);
  assert.equal(signatureAt("mc.teleport(", "pt-br")!.documentation, MC_DOCS["pt-br"].teleport!.summary);
  assert.match(signatureAt("mc.player.get_player_pos(", "ru")!.label, /-> tuple\[float/);

  const print = signatureAt('print("a", 1, ', "ru")!;
  assert.equal(print.activeParam, 0, "every positional value goes to *values");
  assert.equal(signatureAt('print("a", end=', "ru")!.activeParam, 2);
  assert.equal(signatureAt("wall.place(", "ru"), null, "not mc's place");
  assert.equal(signatureAt("build(", "ru"), null);
  assert.equal(
    signatureAt("toString(", "ru"),
    null,
    "a name from Object.prototype is the student's function",
  );
});

test("hover texts and the student's words", () => {
  assert.match(hoverFor("fill", "pt-br")!, /^```python\nfill\(x1, y1, z1, x2, y2, z2, block/);
  assert.match(hoverFor("range", "ru")!, /range\(5\)/);
  assert.equal(hoverFor("wall", "ru"), null);
  assert.deepEqual(
    documentWords(['дом = 5  # comment words\ns = "words in a string"\ndef build_wall(height):\n    pass']),
    ["build_wall", "height", "дом"],
  );
  assert.deepEqual(
    documentWords(["place(1, 2, 3, 'a')\nprint(x)"]),
    [],
    "known names and one letter are left out",
  );
});

/** What the fake Monaco's providers are called with and return. */
interface FakeItem {
  label: string;
  kind: number;
  range: object;
  insertTextRules?: number;
  documentation?: { value: string; isTrusted: boolean; supportHtml: boolean };
}
interface FakeHint {
  value: {
    activeParameter: number;
    signatures: { parameters: { label: [number, number] }[] }[];
  };
}
interface FakeHover {
  contents: { value: string }[];
}
interface FakeProviders {
  completion: {
    provideCompletionItems(
      model: FakeModel,
      position: { lineNumber: number; column: number },
    ): Promise<{ suggestions: FakeItem[] }>;
  };
  signature: {
    provideSignatureHelp(
      model: FakeModel,
      position: { lineNumber: number; column: number },
    ): Promise<FakeHint | null>;
  };
  hover: {
    provideHover(
      model: FakeModel,
      position: { lineNumber: number; column: number },
    ): Promise<FakeHover | null>;
  };
}
type FakeModel = ReturnType<typeof fakeModel>;

test("Monaco providers: snippets, markdown without HTML, signatures, hover only on names", async () => {
  const providers = {} as FakeProviders;
  const register = (kind: keyof FakeProviders) => (language: string, provider: unknown) => {
    assert.equal(language, "python");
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
      },
      CompletionItemInsertTextRule: { InsertAsSnippet: 4 },
      registerCompletionItemProvider: register("completion"),
      registerSignatureHelpProvider: register("signature"),
      registerHoverProvider: register("hover"),
    },
  };
  registerHints(fakeMonaco as unknown as typeof monaco, { locale: "ru", sources: () => ["tower = 1"] });

  const text = "from mc import *\nwall.place(1)\npla";
  const model = fakeModel(text);
  const position = { lineNumber: 3, column: 4 };
  const { suggestions } = await providers.completion.provideCompletionItems(model, position);
  const place = suggestions.find((item) => item.label === "place")!;
  assert.equal(place.kind, 1);
  assert.deepEqual(place.range, { startLineNumber: 3, endLineNumber: 3, startColumn: 1, endColumn: 4 });
  assert.deepEqual(place.documentation!.isTrusted, false);
  assert.equal(place.documentation!.supportHtml, false);
  const snippet = suggestions.find((item) => item.kind === 7)!;
  assert.equal(snippet.insertTextRules, 4);
  assert.ok(suggestions.some((item) => item.label === "tower"));

  const help = (await providers.signature.provideSignatureHelp(fakeModel("mc.place(1, "), {
    lineNumber: 1,
    column: 13,
  }))!;
  assert.equal(help.value.activeParameter, 1);
  assert.deepEqual(help.value.signatures[0]!.parameters[0]!.label, [6, 7], "x in place(x, ...");
  assert.equal(
    await providers.signature.provideSignatureHelp(fakeModel("x = 1"), { lineNumber: 1, column: 6 }),
    null,
  );

  assert.equal(
    await providers.hover.provideHover(model, { lineNumber: 3, column: 2 }),
    null,
    "pla is not a known name",
  );
  const hover = (await providers.hover.provideHover(fakeModel("mc.world.place(1)"), {
    lineNumber: 1,
    column: 11,
  }))!;
  assert.match(hover.contents[0]!.value, /Ставит блок/);
  assert.equal(
    await providers.hover.provideHover(model, { lineNumber: 2, column: 7 }),
    null,
    "wall.place is not mc's",
  );
});

/**
 * A Monaco text model over a string, with what the providers call.
 * @param {string} text
 */
function fakeModel(text: string) {
  const lines = text.split("\n");
  const offset = (lineNumber: number, column: number) =>
    lines.slice(0, lineNumber - 1).reduce((sum: number, line: string) => sum + line.length + 1, 0) +
    column -
    1;
  const wordAt = (position: { lineNumber: number; column: number }) => {
    const line = lines[position.lineNumber - 1]!;
    let start = position.column - 1;
    let end = start;
    while (start > 0 && /\w/.test(line[start - 1]!)) start -= 1;
    while (end < line.length && /\w/.test(line[end]!)) end += 1;
    return { line, start, end };
  };
  return {
    getValueInRange: (range: {
      startLineNumber: number;
      startColumn: number;
      endLineNumber: number;
      endColumn: number;
    }) =>
      text.slice(
        offset(range.startLineNumber, range.startColumn),
        offset(range.endLineNumber, range.endColumn),
      ),
    getWordUntilPosition(position: { lineNumber: number; column: number }) {
      const { line, start } = wordAt(position);
      return {
        word: line.slice(start, position.column - 1),
        startColumn: start + 1,
        endColumn: position.column,
      };
    },
    getWordAtPosition(position: { lineNumber: number; column: number }) {
      const { line, start, end } = wordAt(position);
      return start === end
        ? null
        : { word: line.slice(start, end), startColumn: start + 1, endColumn: end + 1 };
    },
  };
}

test("a new mc function is offered with its docstring, though mc-docs.js has no text for it", () => {
  onTestFinished(() => registerMcApi(MC_API));
  const api = structuredClone(MC_API);
  api.functions.push({
    name: "build_tower",
    module: "world",
    returns: "None",
    doc: "Build a stone tower.",
    params: [
      { name: "x", type: "float", default: null, options: null, doc: "X of the base." },
      { name: "height", type: "int", default: "5", options: ["5", "10"], doc: "" },
    ],
  });
  registerMcApi(api);

  const tower = suggest("mc.world.", "ru").find((item) => item.label === "build_tower")!;
  assert.equal(tower.detail, "build_tower(x, height=5)");
  assert.equal(tower.documentation, "Build a stone tower.\n\n- `x` — X of the base.");
  assert.ok(labels(suggest("from mc.world import ", "pt-br")).includes("build_tower"));
  assert.ok(labels(suggest("mc.", "ru")).includes("build_tower"));
  const hint = signatureAt("mc.world.build_tower(1, ", "ru")!;
  assert.equal(hint.label, "build_tower(x, height=5)");
  assert.equal(hint.activeParam, 1);
  assert.equal(hint.documentation, "Build a stone tower.");
  assert.match(hoverAt("mc.world.", "build_tower", "ru")!, /Build a stone tower/);
  assert.deepEqual(labels(suggest('mc.world.build_tower(1, height="', "ru")), ["5", "10"]);
  // Known names keep their texts in the student's language
  assert.equal(signatureAt("mc.world.place(", "ru")!.documentation, MC_DOCS.ru.place!.summary);
});

test("the manifest comes from pylib/mc as it is: a new submodule and function show up", () => {
  onTestFinished(() => registerMcApi(MC_API));
  const api = buildMcApi();
  assert.deepEqual(
    api.functions.map((fn) => fn.name),
    MC_FUNCTIONS.map((fn) => fn.name),
  );
  assert.ok(
    api.modules.find((module) => module.name === "world")!.doc,
    "module docstrings for modules without a text",
  );
});

test("without the manifest the static layer leaves the mc tree to Jedi", () => {
  onTestFinished(() => registerMcApi(MC_API));
  assert.equal(staticKnows("mc.world."), true);
  registerMcApi(NO_MC_API);
  assert.equal(staticKnows("mc.world."), false);
  assert.equal(staticKnows("from mc.world import "), false);
  assert.deepEqual(suggest("mc.world.", "ru"), []);
  assert.equal(signatureAt("mc.world.place(", "ru"), null);
});
