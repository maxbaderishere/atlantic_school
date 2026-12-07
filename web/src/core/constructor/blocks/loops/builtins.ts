// Blockly's built-in loops: repeat N times, repeat while / until. `controls_for` (count with a
// variable) is defined here too but lives in the "lists" category.

import { defineBlock, plug, shadowMaterial, shadowNumber, shadowText } from "../../define.ts";

/** message("<text>"), for loop bodies of examples. */
const say = (text: string) => plug({ type: "mc_message", inputs: { TEXT: shadowText(text) } });

export default [
  defineBlock({
    type: "controls_repeat_ext",
    category: "loops",
    order: 10,
    builtin: true,
    toolbox: { inputs: { TIMES: shadowNumber(10) } },
    // Without Blockly's "do" before the inner blocks: the block is shorter
    messages: { ru: { CONTROLS_REPEAT_INPUT_DO: "" }, "pt-br": { CONTROLS_REPEAT_INPUT_DO: "" } },
    docs: {
      ru: { description: "Повторяет блоки внутри столько раз, сколько указано." },
      "pt-br": { description: "Repete os blocos de dentro o número de vezes indicado." },
    },
    examples: [
      {
        blocks: [{ type: "controls_repeat_ext", inputs: { TIMES: shadowNumber(3), DO: say("hi") } }],
        python: 'for count in range(3):\n    yield\n    message("hi")\n    yield\n',
      },
    ],
  }),

  defineBlock({
    type: "controls_for",
    category: "lists",
    order: 10,
    builtin: true,
    toolbox: { inputs: { FROM: shadowNumber(1), TO: shadowNumber(10), BY: shadowNumber(1) } },
    // Without Blockly's "do" before the inner blocks: the block is shorter
    messages: { ru: { CONTROLS_FOR_INPUT_DO: "" }, "pt-br": { CONTROLS_FOR_INPUT_DO: "" } },
    docs: {
      ru: {
        description:
          "Считает переменной от и до с шагом и каждый раз выполняет блоки внутри. Оба края включены.",
      },
      "pt-br": {
        description:
          "Conta com uma variável de … até … com passo e a cada vez executa os blocos de dentro. Inclui os dois.",
      },
    },
    examples: [
      {
        blocks: [
          {
            type: "controls_for",
            fields: { VAR: { name: "i" } },
            inputs: {
              FROM: shadowNumber(0),
              TO: shadowNumber(4),
              BY: shadowNumber(1),
              DO: plug({
                type: "mc_place",
                inputs: {
                  BLOCK: shadowMaterial("stone"),
                  X: plug({ type: "variables_get", fields: { VAR: { name: "i" } } }),
                  Y: shadowNumber(64),
                  Z: shadowNumber(0),
                },
              }),
            },
          },
        ],
        python: 'for i in range(5):\n    yield\n    place(i, 64, 0, "stone")\n    yield\n',
      },
    ],
  }),

  defineBlock({
    type: "controls_whileUntil",
    category: "loops",
    order: 30,
    builtin: true,
    toolbox: { fields: { MODE: "WHILE" } },
    // Without Blockly's "do" before the inner blocks: the block is shorter
    messages: { ru: { CONTROLS_WHILEUNTIL_INPUT_DO: "" }, "pt-br": { CONTROLS_WHILEUNTIL_INPUT_DO: "" } },
    docs: {
      ru: { description: "Повторяет, пока условие верно («пока») или пока не станет верным («до»)." },
      "pt-br": {
        description: "Repete enquanto a condição é verdadeira («enquanto») ou até ficar verdadeira («até»).",
      },
    },
    examples: [
      {
        blocks: [
          {
            type: "controls_whileUntil",
            fields: { MODE: "UNTIL" },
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
  }),
];
