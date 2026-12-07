// @vitest-environment node
// The contract of the block registry: what every block module must have, so a new block that
// forgets a text, a generator or an example fails here and not in front of a student.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, test } from "vitest";
import path from "node:path";

import { CATEGORIES } from "../../../src/core/constructor/categories.ts";
import { LOCALES } from "../../../src/core/shared/locale.ts";
import { BLOCKS } from "../../../src/core/constructor/registry.ts";
import { buildToolbox } from "../../../src/core/constructor/toolbox.ts";
import { ENTITIES } from "../../../src/core/shared/entities.ts";
import { EFFECTS } from "../../../src/core/shared/effects.ts";
import { ITEMS } from "../../../src/core/shared/items.ts";
import { MATERIALS } from "../../../src/core/shared/materials.ts";
import { PARTICLES } from "../../../src/core/shared/particles.ts";
import { SOUNDS } from "../../../src/core/shared/sounds.ts";
import { Blockly, failOnBlocklyWarnings, pythonGenerator, typesIn } from "./harness.ts";
import { ROOT } from "../../paths.ts";
import type { BlockDescriptor } from "../../../src/core/constructor/define.ts";
import type { Locale } from "../../../src/core/shared/locale.ts";

const BLOCKS_DIR = path.join(ROOT, "web/src/core/constructor/blocks");
const MESSAGE_REF = /%\{BKY_([A-Z0-9_]+)\}/g;

/**
 * The block's Blockly definition as one string, for a language.
 * @param block
 * @param locale
 */
function definitionText(block: Readonly<BlockDescriptor>, locale: Locale): string {
  const definition = typeof block.definition === "function" ? block.definition({ locale }) : block.definition;
  return JSON.stringify(definition);
}

/** Names in the `__all__` lists of the student's `mc` module. */
function mcNames(): Set<string> {
  const dir = path.join(ROOT, "pylib/atlantic_school");
  const names = new Set<string>();
  for (const file of readdirSync(dir, { recursive: true, encoding: "utf-8" }).filter((name) =>
    name.endsWith(".py"),
  )) {
    const match = /__all__(?:: list\[str\])? = \[([^\]]*)\]/.exec(
      readFileSync(path.join(dir, file), "utf-8"),
    );
    for (const [, name] of match?.[1]!.matchAll(/"([^"]+)"/g) ?? []) {
      names.add(name!);
    }
    // Methods of the public classes: `Entity.move_to` for `def move_to(self` inside `class Entity`
    const source = readFileSync(path.join(dir, file), "utf-8");
    for (const [, cls, body] of source.matchAll(
      /^class (\w+)\b[^\n]*:\r?\n((?:(?:[ \t]+[^\n]*|\r)?\n)*)/gm,
    )) {
      for (const [, method] of body!.matchAll(/^[ \t]+def (\w+)\(self/gm)) {
        names.add(`${cls}.${method}`);
      }
    }
  }
  return names;
}

test("block types are unique", () => {
  const types = BLOCKS.map((block) => block.type);
  assert.deepEqual(
    types.filter((type, i) => types.indexOf(type) !== i),
    [],
  );
});

for (const block of BLOCKS) {
  describe(block.type, () => {
    test("is in a known category, with an order", () => {
      assert.ok(
        CATEGORIES.some((category) => category.id === block.category),
        block.category,
      );
      assert.equal(typeof block.order, "number");
    });

    test("is defined in Blockly and has a Python generator", () => {
      assert.ok(Blockly.Blocks[block.type], "no Blockly definition");
      assert.equal(typeof pythonGenerator.forBlock[block.type], "function", "no generator");
      if (!block.builtin) {
        assert.ok(block.definition, "a block of ours needs a definition");
        assert.equal(typeof block.generator, "function", "a block of ours needs a generator");
      }
    });

    test("has docs in every language", () => {
      for (const locale of LOCALES) {
        assert.ok(block.docs?.[locale]?.description?.trim(), `no description in ${locale}`);
      }
    });

    test("has every text it uses in every language", () => {
      const keys = LOCALES.map((locale) => Object.keys(block.messages?.[locale] ?? {}).sort());
      for (const [i, locale] of LOCALES.entries()) {
        assert.deepEqual(keys[i], keys[0], `${locale} has other texts than ${LOCALES[0]}`);
      }
      if (block.builtin) {
        // A built-in block may only reword Blockly's own texts
        for (const key of keys[0] ?? []) {
          assert.ok(key in Blockly.Msg, `${key} is not a text of Blockly`);
        }
        return;
      }
      for (const locale of LOCALES) {
        for (const [, key] of definitionText(block, locale).matchAll(MESSAGE_REF)) {
          assert.ok(block.messages?.[locale]?.[key!], `no text ${key} in ${locale}`);
        }
      }
    });

    test("describes every input in every language: errors name the argument that way", () => {
      if (block.builtin) {
        return;
      }
      for (const locale of LOCALES) {
        for (const [, name] of definitionText(block, locale).matchAll(
          /"type":"input_value","name":"([A-Z0-9_]+)"/g,
        )) {
          assert.ok(block.docs[locale].args?.[name!]?.trim(), `no docs.${locale}.args.${name}`);
        }
      }
    });

    test("has an example that uses it", () => {
      assert.ok(block.examples.length > 0, "no examples");
      assert.ok(
        block.examples.some((example) => typesIn(example.blocks ?? example.workspace).has(block.type)),
        "no example contains the block itself",
      );
    });

    test("calls only functions the mc module has", () => {
      const names = mcNames();
      for (const name of block.python ?? []) {
        assert.ok(names.has(name), `mc has no ${name}`);
      }
    });
  });
}

test("every block module is listed in blocks/index.js", () => {
  const index = readFileSync(path.join(BLOCKS_DIR, "index.ts"), "utf-8");
  const modules = readdirSync(BLOCKS_DIR, { recursive: true, encoding: "utf-8" })
    .map((file) => file.split(path.sep).join("/"))
    .filter((file) => file.endsWith(".ts") && file !== "index.ts");
  assert.deepEqual(
    modules.filter((file) => !index.includes(`"./${file}"`)),
    [],
  );
});

test("categories have names in every language and are not empty", () => {
  for (const category of CATEGORIES) {
    for (const locale of LOCALES) {
      assert.ok(category.name[locale], `${category.id}: no name in ${locale}`);
    }
    if (!category.custom) {
      assert.ok(
        BLOCKS.some((block) => block.category === category.id),
        `${category.id} has no blocks`,
      );
    }
  }
});

test("the toolbox only lists defined blocks, in every language", () => {
  for (const locale of LOCALES) {
    const toolbox = buildToolbox(BLOCKS, locale);
    for (const type of typesIn(toolbox)) {
      assert.ok(Blockly.Blocks[type], `${locale}: ${type} is not defined`);
    }
  }
});

test("every toolbox entry loads without Blockly warnings, in every language", () => {
  for (const locale of LOCALES) {
    for (const category of buildToolbox(BLOCKS, locale).contents) {
      for (const entry of category.contents ?? []) {
        const { kind: _, ...block } = entry;
        const workspace = new Blockly.Workspace();
        try {
          failOnBlocklyWarnings(() => Blockly.serialization.blocks.append(block, workspace));
        } finally {
          workspace.dispose();
        }
      }
    }
  }
});

test("every block of the lists category has the category colour, the loops keep theirs", () => {
  const colour = CATEGORIES.find((category) => category.id === "lists")?.colour;
  assert.equal(colour, "#ff7878");
  const colourOf = (entry: { kind: string; type?: string }) => {
    const { kind: _kind, ...block } = entry;
    const workspace = new Blockly.Workspace();
    try {
      return Blockly.serialization.blocks.append(block as never, workspace).getColour();
    } finally {
      workspace.dispose();
    }
  };
  const toolbox = buildToolbox(BLOCKS, "ru");
  const lists = toolbox.contents.find((category) => category.name === "Списки");
  assert.ok(lists?.contents);
  assert.ok(
    lists.contents.some((entry) => entry.type === "controls_for"),
    "the counting loop is in the category",
  );
  for (const entry of lists.contents) {
    assert.equal(colourOf(entry).toLowerCase(), "#ff7878", entry.type);
  }
  const repeat = { kind: "block", type: "controls_repeat_ext" };
  assert.notEqual(colourOf(repeat).toLowerCase(), "#ff7878");
});

for (const [name, list] of [
  ["materials", MATERIALS],
  ["items", ITEMS],
  ["particles", PARTICLES],
  ["sounds", SOUNDS],
  ["effects", EFFECTS],
  ["entities", ENTITIES],
] as const) {
  test(`${name} have short ids and names in every language`, () => {
    const ids = list.map((entry) => entry.id);
    assert.equal(new Set(ids).size, ids.length, "duplicate ids");
    for (const entry of list) {
      assert.match(entry.id, list === SOUNDS ? /^[a-z0-9_.]+$/ : /^[a-z0-9_]+$/);
      for (const locale of LOCALES) {
        assert.ok(entry.name[locale], `${entry.id}: no name in ${locale}`);
      }
    }
  });
}

test("no item of the list is forbidden by the plugin's default FORBIDDEN_ITEMS", () => {
  const config = readFileSync(path.join(ROOT, "plugin/mcide/src/main/resources/config.yml"), "utf-8");
  const forbidden = /^forbidden-items:\r?\n((?: {2}- .+\r?\n)+)/m.exec(config)![1]!.match(/[a-z0-9_]+/g)!;
  assert.ok(forbidden.includes("command_block"), "the list was read");
  const refused = ITEMS.filter((item) => forbidden.includes(item.id) || item.id.endsWith("_spawn_egg"));
  assert.deepEqual(refused, []);
});

test("no entity of the list is forbidden by the plugin's default FORBIDDEN_ENTITIES", () => {
  const config = readFileSync(path.join(ROOT, "plugin/mcide/src/main/resources/config.yml"), "utf-8");
  const forbidden = /^forbidden-entities:\r?\n((?: {2}- .+\r?\n)+)/m.exec(config)![1]!.match(/[a-z0-9_]+/g)!;
  assert.ok(forbidden.includes("wither"), "the list was read");
  assert.deepEqual(
    ENTITIES.filter((entity) => forbidden.includes(entity.id)),
    [],
  );
});

test("the tests use the Blockly version the page loads", () => {
  const manifest = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf-8")) as {
    devDependencies: { blockly: string };
  };
  const webManifest = JSON.parse(readFileSync(path.join(ROOT, "web/package.json"), "utf-8")) as {
    dependencies: { blockly: string };
  };
  const installed = JSON.parse(
    readFileSync(path.join(ROOT, "web/node_modules/blockly/package.json"), "utf-8"),
  ) as { version: string };
  assert.equal(manifest.devDependencies.blockly, webManifest.dependencies.blockly);
  assert.equal(installed.version, webManifest.dependencies.blockly);
});
