// "Repeat until": while not <condition>. The body goes through g.loopBody like every loop.

import { defineBlock, plug, shadowMaterial, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_repeat_until",
  category: "loops",
  order: 40,
  definition: {
    message0: "%{BKY_MC_REPEAT_UNTIL}",
    args0: [{ type: "input_value", name: "BOOL", check: "Boolean" }],
    message1: "%1",
    args1: [{ type: "input_statement", name: "DO" }],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
  },
  generator: (block, g) =>
    `while not ${g.value(block, "BOOL", g.Order.LOGICAL_NOT, "False")}:
${g.loopBody(block, "DO")}`,
  messages: {
    ru: { MC_REPEAT_UNTIL: "повторять, пока не %1" },
    "pt-br": { MC_REPEAT_UNTIL: "repetir até que %1" },
  },
  docs: {
    ru: {
      description:
        "Повторяет блоки внутри, пока условие не станет верным. Условие проверяется перед каждым проходом.",
      args: { BOOL: "условие" },
    },
    "pt-br": {
      description:
        "Repete os blocos de dentro até a condição ficar verdadeira. A condição é verificada antes de cada passada.",
      args: { BOOL: "condição" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_repeat_until",
          inputs: {
            BOOL: plug({
              type: "logic_compare",
              fields: { OP: "EQ" },
              inputs: {
                A: plug({
                  type: "mc_get_block",
                  inputs: { X: shadowNumber(0), Y: shadowNumber(64), Z: shadowNumber(0) },
                }),
                B: shadowMaterial("air"),
              },
            }),
            DO: plug({ type: "mc_wait", inputs: { SECONDS: shadowNumber(1) } }),
          },
        },
      ],
      python: 'while not get_block(0, 64, 0) == "air":\n    yield\n    yield from pause(1)\n',
    },
  ],
});
