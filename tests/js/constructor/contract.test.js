// The contract of the block registry: what every block module must have, so a new block that
// forgets a text, a generator or an example fails here and not in front of a student.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { CATEGORIES } from "../../../static/js/constructor/categories.js";
import { LOCALES } from "../../../static/js/shared/locale.js";
import { BLOCKS } from "../../../static/js/constructor/registry.js";
import { buildToolbox } from "../../../static/js/constructor/toolbox.js";
import { BLOCKLY_VERSION } from "../../../static/js/config.js";
import { ENTITIES } from "../../../static/js/shared/entities.js";
import { EFFECTS } from "../../../static/js/shared/effects.js";
import { ITEMS } from "../../../static/js/shared/items.js";
import { MATERIALS } from "../../../static/js/shared/materials.js";
import { PARTICLES } from "../../../static/js/shared/particles.js";
import { SOUNDS } from "../../../static/js/shared/sounds.js";
import { Blockly, pythonGenerator, typesIn } from "./harness.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const BLOCKS_DIR = path.join(ROOT, "static/js/constructor/blocks");
const MESSAGE_REF = /%\{BKY_([A-Z0-9_]+)\}/g;

/**
 * The block's Blockly definition as one string, for a language.
 * @param {import("../../../static/js/constructor/define.js").BlockDescriptor} block
 * @param {string} locale
 */
function definitionText(block, locale) {
  const definition = typeof block.definition === "function" ? block.definition({ locale }) : block.definition;
  return JSON.stringify(definition);
}

/** Names in the `__all__` lists of the student's `mc` module. */
function mcNames() {
  const dir = path.join(ROOT, "pylib/atlantic_school");
  const names = new Set();
  for (const file of readdirSync(dir, { recursive: true }).filter((name) => name.endsWith(".py"))) {
    const match = /__all__(?:: list\[str\])? = \[([^\]]*)\]/.exec(readFileSync(path.join(dir, file), "utf-8"));
    for (const [, name] of match?.[1].matchAll(/"([^"]+)"/g) ?? []) {
      names.add(name);
    }
    // Methods of the public classes: `Entity.move_to` for `def move_to(self` inside `class Entity`
    const source = readFileSync(path.join(dir, file), "utf-8");
    for (const [, cls, body] of source.matchAll(/^class (\w+)\b[^\n]*:\r?\n((?:(?:[ \t]+[^\n]*|\r)?\n)*)/gm)) {
      for (const [, method] of body.matchAll(/^[ \t]+def (\w+)\(self/gm)) {
        names.add(`${cls}.${method}`);
      }
    }
  }
  return names;
}

test("block types are unique", () => {
  const types = BLOCKS.map((block) => block.type);
  assert.deepEqual(types.filter((type, i) => types.indexOf(type) !== i), []);
});

for (const block of BLOCKS) {
  describe(block.type, () => {
    test("is in a known category, with an order", () => {
      assert.ok(CATEGORIES.some((category) => category.id === block.category), block.category);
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
        for (const key of keys[0]) {
          assert.ok(key in Blockly.Msg, `${key} is not a text of Blockly`);
        }
        return;
      }
      for (const locale of LOCALES) {
        for (const [, key] of definitionText(block, locale).matchAll(MESSAGE_REF)) {
          assert.ok(block.messages?.[locale]?.[key], `no text ${key} in ${locale}`);
        }
      }
    });

    test("describes every input in every language: errors name the argument that way", () => {
      if (block.builtin) {
        return;
      }
      for (const locale of LOCALES) {
        for (const [, name] of definitionText(block, locale).matchAll(/"type":"input_value","name":"([A-Z0-9_]+)"/g)) {
          assert.ok(block.docs[locale].args?.[name]?.trim(), `no docs.${locale}.args.${name}`);
        }
      }
    });

    test("has an example that uses it", () => {
      assert.ok(block.examples?.length > 0, "no examples");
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
  const index = readFileSync(path.join(BLOCKS_DIR, "index.js"), "utf-8");
  const modules = readdirSync(BLOCKS_DIR, { recursive: true })
    .map((file) => file.split(path.sep).join("/"))
    .filter((file) => file.endsWith(".js") && file !== "index.js");
  assert.deepEqual(modules.filter((file) => !index.includes(`"./${file}"`)), []);
});

test("categories have names in every language and are not empty", () => {
  for (const category of CATEGORIES) {
    for (const locale of LOCALES) {
      assert.ok(category.name[locale], `${category.id}: no name in ${locale}`);
    }
    if (!category.custom) {
      assert.ok(BLOCKS.some((block) => block.category === category.id), `${category.id} has no blocks`);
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

test("every block of the lists category has the category colour, the loops keep theirs", () => {
  const colour = CATEGORIES.find((category) => category.id === "lists")?.colour;
  assert.equal(colour, "#900020");
  const colourOf = (entry) => {
    const { kind: _kind, ...block } = entry;
    const workspace = new Blockly.Workspace();
    try {
      return Blockly.serialization.blocks.append(block, workspace).getColour();
    } finally {
      workspace.dispose();
    }
  };
  const toolbox = buildToolbox(BLOCKS, "ru");
  const lists = toolbox.contents.find((category) => category.name === "Списки");
  assert.ok(lists.contents.some((entry) => entry.type === "controls_for"), "the counting loop is in the category");
  for (const entry of lists.contents) {
    assert.equal(colourOf(entry).toLowerCase(), "#900020", entry.type);
  }
  const repeat = { kind: "block", type: "controls_repeat_ext" };
  assert.notEqual(colourOf(repeat).toLowerCase(), "#900020");
});

for (const [name, list] of [["materials", MATERIALS], ["items", ITEMS], ["particles", PARTICLES], ["sounds", SOUNDS], ["effects", EFFECTS], ["entities", ENTITIES]]) {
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
  const forbidden = /^forbidden-items:\r?\n((?:  - .+\r?\n)+)/m.exec(config)[1].match(/[a-z0-9_]+/g);
  assert.ok(forbidden.includes("command_block"), "the list was read");
  const refused = ITEMS.filter((item) => forbidden.includes(item.id) || item.id.endsWith("_spawn_egg"));
  assert.deepEqual(refused, []);
});

test("no entity of the list is forbidden by the plugin's default FORBIDDEN_ENTITIES", () => {
  const config = readFileSync(path.join(ROOT, "plugin/mcide/src/main/resources/config.yml"), "utf-8");
  const forbidden = /^forbidden-entities:\r?\n((?:  - .+\r?\n)+)/m.exec(config)[1].match(/[a-z0-9_]+/g);
  assert.ok(forbidden.includes("wither"), "the list was read");
  assert.deepEqual(ENTITIES.filter((entity) => forbidden.includes(entity.id)), []);
});

test("the tests use the Blockly version the page loads", () => {
  const manifest = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf-8"));
  const installed = JSON.parse(readFileSync(path.join(ROOT, "node_modules/blockly/package.json"), "utf-8"));
  assert.equal(manifest.devDependencies.blockly, BLOCKLY_VERSION);
  assert.equal(installed.version, BLOCKLY_VERSION);
});
