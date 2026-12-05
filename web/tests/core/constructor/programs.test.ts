// @vitest-environment node
// Whole programs, as a student would build them: their Python is compared with the snapshot file
// of the old node:test run (tests/js/constructor/programs.test.js.snapshot), which is read-only here.

import assert from "node:assert/strict";
import path from "node:path";
import { test } from "vitest";

import { shadowMaterial, shadowNumber, shadowText, plug } from "../../../src/core/constructor/define.ts";
import type { BlocklyJson } from "../../../src/core/constructor/define.ts";
import { ROOT } from "../../paths.ts";
import { toPython, underWhenRun } from "./harness.ts";
import { readOldSnapshots } from "./old-snapshots.ts";

const OLD = readOldSnapshots(path.join(ROOT, "tests/js/constructor/programs.test.js.snapshot"));

const variable = (name: string) => plug({ type: "variables_get", fields: { VAR: { name } } });
const add = (a: BlocklyJson, b: BlocklyJson) =>
  plug({ type: "math_arithmetic", fields: { OP: "ADD" }, inputs: { A: a, B: b } });

test("a tower next to the player", () => {
  const program = underWhenRun([
    { type: "mc_where_am_i" },
    {
      type: "controls_for",
      fields: { VAR: { name: "высота" } },
      inputs: {
        FROM: shadowNumber(0),
        TO: shadowNumber(9),
        BY: shadowNumber(1),
        DO: plug({
          type: "mc_place",
          inputs: {
            BLOCK: shadowMaterial("stone_bricks"),
            X: add(variable("x"), shadowNumber(2)),
            Y: add(variable("y"), variable("высота")),
            Z: variable("z"),
          },
          next: { block: { type: "mc_wait", inputs: { SECONDS: shadowNumber(0.2) } } },
        }),
      },
    },
    { type: "mc_message", inputs: { TEXT: shadowText("Башня готова!") } },
  ]);
  assert.equal("\n" + toPython(program) + "\n", OLD.get("a tower next to the player 1"));
});

test("a checkerboard floor", () => {
  const even = plug({
    type: "logic_compare",
    fields: { OP: "EQ" },
    inputs: {
      A: plug({
        type: "math_modulo",
        inputs: { DIVIDEND: add(variable("i"), variable("j")), DIVISOR: shadowNumber(2) },
      }),
      B: shadowNumber(0),
    },
  });
  const placeAt = (material: string) =>
    plug({
      type: "mc_place",
      inputs: { BLOCK: shadowMaterial(material), X: variable("i"), Y: shadowNumber(63), Z: variable("j") },
    });
  const program = underWhenRun([
    {
      type: "controls_for",
      fields: { VAR: { name: "i" } },
      inputs: {
        FROM: shadowNumber(0),
        TO: shadowNumber(7),
        BY: shadowNumber(1),
        DO: plug({
          type: "controls_for",
          fields: { VAR: { name: "j" } },
          inputs: {
            FROM: shadowNumber(0),
            TO: shadowNumber(7),
            BY: shadowNumber(1),
            DO: plug({
              type: "controls_if",
              extraState: { hasElse: true },
              inputs: { IF0: even, DO0: placeAt("white_wool"), ELSE: placeAt("black_wool") },
            }),
          },
        }),
      },
    },
  ]);
  assert.equal("\n" + toPython(program) + "\n", OLD.get("a checkerboard floor 1"));
});

test("a random pillar, halved", () => {
  const program = underWhenRun([
    {
      type: "variables_set",
      fields: { VAR: { name: "размер" } },
      inputs: {
        VALUE: plug({ type: "math_random_int", inputs: { FROM: shadowNumber(2), TO: shadowNumber(10) } }),
      },
    },
    {
      type: "mc_fill",
      inputs: {
        BLOCK: plug({ type: "mc_material_id", fields: { ID: "amethyst_block" } }),
        X1: shadowNumber(0),
        Y1: shadowNumber(64),
        Z1: shadowNumber(0),
        X2: shadowNumber(0),
        Y2: add(
          shadowNumber(64),
          plug({ type: "mc_int_divide", inputs: { A: variable("размер"), B: shadowNumber(2) } }),
        ),
        Z2: shadowNumber(0),
      },
    },
    {
      type: "controls_whileUntil",
      fields: { MODE: "WHILE" },
      inputs: {
        BOOL: plug({ type: "logic_boolean", fields: { BOOL: "TRUE" } }),
        DO: plug({ type: "mc_message", inputs: { TEXT: variable("размер") } }),
      },
    },
  ]);
  assert.equal("\n" + toPython(program) + "\n", OLD.get("a random pillar, halved 1"));
});

test("two scripts, each a function, run side by side; blocks lying apart are left out", () => {
  const program: BlocklyJson = {
    blocks: {
      blocks: [
        {
          type: "mc_when_run",
          x: 0,
          y: 200,
          next: { block: { type: "mc_message", inputs: { TEXT: shadowText("second") } } },
        },
        {
          type: "mc_when_run",
          x: 0,
          y: 0,
          next: { block: { type: "mc_message", inputs: { TEXT: shadowText("first") } } },
        },
        {
          type: "mc_teleport",
          x: 400,
          y: 0,
          inputs: { X: shadowNumber(0), Y: shadowNumber(0), Z: shadowNumber(0) },
        },
      ],
    },
  };
  assert.equal(
    "\n" + toPython(program) + "\n",
    OLD.get("two scripts, each a function, run side by side; blocks lying apart are left out 1"),
  );
});

test("an empty program", () => {
  assert.equal("\n" + toPython(underWhenRun([])) + "\n", OLD.get("an empty program 1"));
});

test("the old snapshot file has exactly these programs", () => {
  assert.deepEqual(
    [...OLD.keys()].sort(),
    [
      "a checkerboard floor 1",
      "a random pillar, halved 1",
      "a tower next to the player 1",
      "an empty program 1",
      "two scripts, each a function, run side by side; blocks lying apart are left out 1",
    ].sort(),
  );
});
