// @vitest-environment node
// The reference of mc for the IDE's "Documentation" panel (src/core/ide/reference.ts): every public
// name of the manifest in its submodule, with the student's texts.

import assert from "node:assert/strict";
import { test } from "vitest";

import { MC_API } from "./mc-api-fixture.ts";
import type { McApi } from "../../../src/core/ide/mc-api.ts";
import { MC_DOCS, MC_MODULE_DOCS } from "../../../src/core/ide/mc-docs.ts";
import { mcReference } from "../../../src/core/ide/reference.ts";
import { LOCALES } from "../../../src/core/shared/locale.ts";

test("every public function and class of mc is in its submodule's section, once", () => {
  const reference = mcReference(MC_API, "ru");
  const listed = reference.flatMap((section) =>
    section.entries.map((entry) => `${section.module}.${entry.name}`),
  );
  const service = MC_API.modules.filter((module) => module.service).map((module) => module.name);
  const expected = [...MC_API.functions, ...MC_API.classes]
    .filter((item) => !service.includes(item.module))
    .map((item) => `${item.module}.${item.name}`);
  assert.deepEqual([...listed].sort(), [...expected].sort());
  assert.ok(
    listed.every((name) => !name.split(".")[1]?.startsWith("_")),
    "no private names",
  );
});

test("submodules with functions come first; inside one, functions before classes", () => {
  const reference = mcReference(MC_API, "ru");
  const counts = reference.map(
    (section) => section.entries.filter((entry) => entry.kind === "function").length,
  );
  assert.deepEqual(
    counts,
    [...counts].sort((a, b) => b - a),
  );
  for (const section of reference) {
    const kinds = section.entries.map((entry) => entry.kind);
    assert.deepEqual(
      kinds,
      [...kinds].sort((a, b) => (a === b ? 0 : a === "function" ? -1 : 1)),
      section.module,
    );
  }
});

test("a function reads as the student calls it, with the texts of mc-docs.ts", () => {
  for (const locale of LOCALES) {
    const world = mcReference(MC_API, locale).find((section) => section.module === "world");
    assert.ok(world);
    assert.equal(world.title, "mc.world");
    assert.equal(world.summary, MC_MODULE_DOCS[locale]["world"]);
    const place = world.entries.find((entry) => entry.name === "place");
    assert.ok(place);
    assert.ok(place.signature);
    assert.match(place.signature, /^mc\.world\.place\(x, y, z, block/);
    assert.equal(place.summary, MC_DOCS[locale]["place"]?.summary);
    assert.deepEqual(
      place.params.find((param) => param.name === "x"),
      { name: "x", text: MC_DOCS[locale]["place"]?.params?.["x"] },
    );
  }
});

test("a class lists its fields and public methods with their texts", () => {
  const world = mcReference(MC_API, "ru").find((section) => section.module === "world");
  assert.ok(world);
  const entity = world.entries.find((entry) => entry.name === "Entity");
  const cls = MC_API.classes.find((item) => item.name === "Entity");
  assert.ok(entity);
  assert.ok(cls);
  assert.equal(entity.kind, "class");
  assert.equal(entity.signature, null);
  assert.deepEqual(
    entity.members.map((member) => member.name),
    [...cls.attributes, ...cls.methods].map((m) => m.name),
  );
  const teleport = entity.members.find((member) => member.name === "teleport");
  assert.ok(teleport);
  assert.ok(teleport.signature);
  assert.match(teleport.signature, /^entity\.teleport\(x, y, z\)/);
  assert.equal(teleport.text, MC_DOCS.ru["Entity"]?.members?.["teleport"]);
});

test("a name without a text yet shows its docstring", () => {
  const api: McApi = {
    modules: [{ name: "magic", doc: "Magic." }],
    functions: [
      {
        name: "zap",
        module: "magic",
        params: [{ name: "power", type: "int", default: "1", options: null, doc: "How hard." }],
        returns: "None",
        doc: "Zap it.",
      },
    ],
    classes: [],
  };
  const [section] = mcReference(api, "ru");
  assert.ok(section);
  assert.equal(section.summary, "Magic.");
  assert.deepEqual(section.entries[0], {
    name: "zap",
    kind: "function",
    signature: "mc.magic.zap(power=1)",
    summary: "Zap it.",
    params: [{ name: "power", text: "How hard." }],
    members: [],
  });
});

test("a service module of mc is not in the documentation: the student never calls it", () => {
  for (const locale of LOCALES) {
    const titles = mcReference(MC_API, locale).map((section) => section.title);
    assert.ok(titles.includes("mc.world"));
    assert.ok(!titles.includes("mc.models"));
  }
});

test.fails("no function shows the world argument: it is a service one, students have one world", () => {
  for (const locale of LOCALES) {
    for (const section of mcReference(MC_API, locale)) {
      for (const entry of section.entries) {
        assert.doesNotMatch(entry.signature ?? "", /world=/, entry.name);
        assert.ok(!entry.params.some((param) => param.name === "world"), entry.name);
      }
    }
  }
});

test.fails("spawn_entity says it returns the spawned mob, without a word about UUID", () => {
  const entries = mcReference(MC_API, "ru").flatMap((section) => section.entries);
  const summary = entries.find((entry) => entry.name === "spawn_entity")?.summary ?? "";
  assert.match(summary, /Возвращает призванное существо\.$/);
  assert.doesNotMatch(summary, /UUID/);
});
