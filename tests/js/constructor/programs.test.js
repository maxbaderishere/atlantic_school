// Whole programs, as a student would build them: their Python is kept in a snapshot file
// (programs.test.js.snapshot) to be read in review. After a deliberate change of the generated
// code, update it with `npm run test:update` and read the diff.

import { test } from "node:test";

import { shadowMaterial, shadowNumber, shadowText, plug } from "../../../static/js/constructor/define.js";
import { toPython, underWhenRun } from "./harness.js";

/** Snapshots keep the code as is, not as a JSON string with "\n". */
const AS_TEXT = { serializers: [(code) => code] };

const variable = (name) => plug({ type: "variables_get", fields: { VAR: { name } } });
const add = (a, b) => plug({ type: "math_arithmetic", fields: { OP: "ADD" }, inputs: { A: a, B: b } });

test("a tower next to the player", (t) => {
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
  t.assert.snapshot(toPython(program), AS_TEXT);
});

test("a checkerboard floor", (t) => {
  const even = plug({
    type: "logic_compare",
    fields: { OP: "EQ" },
    inputs: {
      A: plug({ type: "math_modulo", inputs: { DIVIDEND: add(variable("i"), variable("j")), DIVISOR: shadowNumber(2) } }),
      B: shadowNumber(0),
    },
  });
  const placeAt = (material) => plug({
    type: "mc_place",
    inputs: { BLOCK: shadowMaterial(material), X: variable("i"), Y: shadowNumber(63), Z: variable("j") },
  });
  const program = underWhenRun([{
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
  }]);
  t.assert.snapshot(toPython(program), AS_TEXT);
});

test("a random pillar, halved", (t) => {
  const program = underWhenRun([
    {
      type: "variables_set",
      fields: { VAR: { name: "размер" } },
      inputs: { VALUE: plug({ type: "math_random_int", inputs: { FROM: shadowNumber(2), TO: shadowNumber(10) } }) },
    },
    {
      type: "mc_fill",
      inputs: {
        BLOCK: plug({ type: "mc_material_id", fields: { ID: "amethyst_block" } }),
        X1: shadowNumber(0),
        Y1: shadowNumber(64),
        Z1: shadowNumber(0),
        X2: shadowNumber(0),
        Y2: add(shadowNumber(64), plug({ type: "mc_int_divide", inputs: { A: variable("размер"), B: shadowNumber(2) } })),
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
  t.assert.snapshot(toPython(program), AS_TEXT);
});

test("two scripts, each a function, run side by side; blocks lying apart are left out", (t) => {
  const program = {
    blocks: {
      blocks: [
        { type: "mc_when_run", x: 0, y: 200, next: { block: { type: "mc_message", inputs: { TEXT: shadowText("second") } } } },
        { type: "mc_when_run", x: 0, y: 0, next: { block: { type: "mc_message", inputs: { TEXT: shadowText("first") } } } },
        { type: "mc_teleport", x: 400, y: 0, inputs: { X: shadowNumber(0), Y: shadowNumber(0), Z: shadowNumber(0) } },
      ],
    },
  };
  t.assert.snapshot(toPython(program), AS_TEXT);
});

test("an empty program", (t) => {
  t.assert.snapshot(toPython(underWhenRun([])), AS_TEXT);
});
