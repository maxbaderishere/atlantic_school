// The shadow helpers of the dropdown blocks: a value the dropdown does not have throws instead of
// Blockly silently keeping the first option.

import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { shadowEntity } from "../../../src/core/constructor/blocks/entities/entity.ts";
import { shadowEffect } from "../../../src/core/constructor/blocks/player/effect.ts";
import { shadowTimeOfDay } from "../../../src/core/constructor/blocks/player/time-of-day.ts";
import { shadowItem } from "../../../src/core/constructor/blocks/world/item.ts";
import { shadowParticle } from "../../../src/core/constructor/blocks/world/particle.ts";
import { shadowSound } from "../../../src/core/constructor/blocks/world/sound.ts";
import { shadowMaterial } from "../../../src/core/constructor/define.ts";
import type { BlocklyJson } from "../../../src/core/constructor/define.ts";
import { EFFECTS } from "../../../src/core/shared/effects.ts";
import { ENTITIES } from "../../../src/core/shared/entities.ts";
import { ITEMS } from "../../../src/core/shared/items.ts";
import { MATERIALS } from "../../../src/core/shared/materials.ts";
import { PARTICLES } from "../../../src/core/shared/particles.ts";
import { SOUNDS } from "../../../src/core/shared/sounds.ts";

interface Row {
  helper: (value: string) => BlocklyJson;
  name: string;
  type: string;
  field: string;
  options: readonly string[];
  source: string;
}

const ROWS: Row[] = [
  {
    helper: shadowMaterial,
    name: "shadowMaterial",
    type: "mc_material",
    field: "MATERIAL",
    options: MATERIALS.map((m) => m.id),
    source: "shared/materials.ts",
  },
  {
    helper: shadowItem,
    name: "shadowItem",
    type: "mc_item",
    field: "ITEM",
    options: ITEMS.map((i) => i.id),
    source: "shared/items.ts",
  },
  {
    helper: shadowEffect,
    name: "shadowEffect",
    type: "mc_effect",
    field: "EFFECT",
    options: EFFECTS.map((e) => e.id),
    source: "shared/effects.ts",
  },
  {
    helper: shadowParticle,
    name: "shadowParticle",
    type: "mc_particle",
    field: "PARTICLE",
    options: PARTICLES.map((p) => p.id),
    source: "shared/particles.ts",
  },
  {
    helper: shadowSound,
    name: "shadowSound",
    type: "mc_sound",
    field: "SOUND",
    options: SOUNDS.map((s) => s.id),
    source: "shared/sounds.ts",
  },
  {
    helper: shadowEntity,
    name: "shadowEntity",
    type: "mc_entity",
    field: "ENTITY",
    options: ENTITIES.map((e) => e.id),
    source: "shared/entities.ts",
  },
  {
    helper: shadowTimeOfDay,
    name: "shadowTimeOfDay",
    type: "mc_time_of_day",
    field: "TIME",
    options: ["day", "noon", "night", "midnight"],
    source: "TIMES in blocks/player/time-of-day.ts",
  },
];

for (const { helper, name, type, field, options, source } of ROWS) {
  describe(name, () => {
    test("gives its dropdown block set to the value", () => {
      assert.deepEqual(helper(options[0]!), { shadow: { type, fields: { [field]: options[0] } } });
    });

    test("takes every option of its dropdown", () => {
      for (const id of options) {
        assert.doesNotThrow(() => helper(id));
      }
    });

    test("throws on a value its dropdown does not have, naming the helper, the value and the list", () => {
      assert.throws(() => helper("no_such_value"), {
        message: `${name}("no_such_value"): not an option of the ${type} dropdown; the options are the ids in ${source}`,
      });
    });
  });
}

test("shadowMaterial does not take diamond: it is an item, not a block of the list", () => {
  assert.throws(() => shadowMaterial("diamond"), {
    message:
      'shadowMaterial("diamond"): not an option of the mc_material dropdown; the options are the ids in shared/materials.ts',
  });
});
