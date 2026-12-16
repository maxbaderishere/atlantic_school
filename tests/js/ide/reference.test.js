// The reference of mc for the IDE's "Documentation" panel (static/js/ide/reference.js): every public
// name of the manifest in its submodule, with the student's texts.

import assert from "node:assert/strict";
import { test } from "node:test";

import { MC_API } from "./mc-api-fixture.js";
import { MC_DOCS, MC_MODULE_DOCS } from "../../../static/js/ide/mc-docs.js";
import { mcReference } from "../../../static/js/ide/reference.js";
import { LOCALES } from "../../../static/js/shared/locale.js";

test("every public function and class of mc is in its submodule's section, once", () => {
  const reference = mcReference(MC_API, "ru");
  const listed = reference.flatMap((section) => section.entries.map((entry) => `${section.module}.${entry.name}`));
  const service = MC_API.modules.filter((module) => module.service).map((module) => module.name);
  assert.deepEqual(service, ["models"]);
  const expected = [...MC_API.functions, ...MC_API.classes]
    .filter((item) => !service.includes(item.module))
    .map((item) => `${item.module}.${item.name}`);
  assert.deepEqual([...listed].sort(), [...expected].sort());
  assert.ok(listed.every((name) => !name.split(".")[1].startsWith("_")), "no private names");
});

test("submodules with functions come first; inside one, functions before classes", () => {
  const reference = mcReference(MC_API, "ru");
  const counts = reference.map((section) => section.entries.filter((entry) => entry.kind === "function").length);
  assert.deepEqual(counts, [...counts].sort((a, b) => b - a));
  for (const section of reference) {
    const kinds = section.entries.map((entry) => entry.kind);
    assert.deepEqual(kinds, [...kinds].sort((a, b) => (a === b ? 0 : a === "function" ? -1 : 1)), section.module);
  }
});

test("a function reads as the student calls it, with the texts of mc-docs.js", () => {
  for (const locale of LOCALES) {
    const world = mcReference(MC_API, locale).find((section) => section.module === "world");
    assert.equal(world.title, "mc.world");
    assert.equal(world.summary, MC_MODULE_DOCS[locale].world);
    const place = world.entries.find((entry) => entry.name === "place");
    assert.match(place.signature, /^mc\.world\.place\(x, y, z, block/);
    assert.equal(place.summary, MC_DOCS[locale].place.summary);
    assert.deepEqual(place.params.find((param) => param.name === "x"), { name: "x", text: MC_DOCS[locale].place.params.x });
  }
});

test("a class lists its fields and public methods with their texts", () => {
  const world = mcReference(MC_API, "ru").find((section) => section.module === "world");
  const entity = world.entries.find((entry) => entry.name === "Entity");
  const cls = MC_API.classes.find((item) => item.name === "Entity");
  assert.equal(entity.kind, "class");
  assert.equal(entity.signature, null);
  assert.deepEqual(entity.members.map((member) => member.name), [...cls.attributes, ...cls.methods].map((m) => m.name));
  const teleport = entity.members.find((member) => member.name === "teleport");
  assert.match(teleport.signature, /^entity\.teleport\(x, y, z\)/);
  assert.equal(teleport.text, MC_DOCS.ru.Entity.members.teleport);
});

test("a name without a text yet shows its docstring", () => {
  const api = {
    modules: [{ name: "magic", doc: "Magic." }],
    functions: [{ name: "zap", module: "magic", params: [{ name: "power", type: "int", default: "1", options: null, doc: "How hard." }], returns: "None", doc: "Zap it." }],
    classes: [],
  };
  const [section] = mcReference(api, "ru");
  assert.equal(section.summary, "Magic.");
  assert.deepEqual(section.entries[0], {
    name: "zap", kind: "function", signature: "mc.magic.zap(power=1)", summary: "Zap it.",
    params: [{ name: "power", text: "How hard." }], members: [],
  });
});
