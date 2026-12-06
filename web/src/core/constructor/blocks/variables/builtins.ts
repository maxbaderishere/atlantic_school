// Blockly's variable blocks. The "Variables" category is dynamic (categories.js): Blockly lists
// these blocks itself, with a button to create a variable, so they need no toolbox entries.

import { defineBlock, plug, shadowNumber } from "../../define.ts";

const get = (name: string) => plug({ type: "variables_get", fields: { VAR: { name } } });

export default [
  defineBlock({
    type: "variables_set",
    category: "variables",
    order: 10,
    builtin: true,
    docs: {
      ru: { description: "Запоминает значение в переменной." },
      "pt-br": { description: "Guarda um valor numa variável." },
    },
    examples: [
      {
        blocks: [
          { type: "variables_set", fields: { VAR: { name: "счёт" } }, inputs: { VALUE: shadowNumber(0) } },
        ],
        python: "счёт = 0\nyield\n",
      },
    ],
  }),

  defineBlock({
    type: "variables_get",
    category: "variables",
    order: 20,
    builtin: true,
    docs: {
      ru: { description: "Значение переменной." },
      "pt-br": { description: "O valor de uma variável." },
    },
    examples: [
      {
        blocks: [
          {
            type: "variables_set",
            fields: { VAR: { name: "pontuação" } },
            inputs: { VALUE: shadowNumber(5) },
          },
          { type: "mc_message", inputs: { TEXT: get("pontuação") } },
        ],
        python: "pontuação = 5\nmessage(pontuação)\nyield\n",
      },
    ],
  }),

  defineBlock({
    type: "math_change",
    category: "variables",
    order: 30,
    builtin: true,
    // Blockly guards against non-numbers with isinstance() and an extra import; children read `+=`
    generator: (block, g) => `${g.variable(block, "VAR")} += ${g.value(block, "DELTA", g.Order.ADDITIVE)}\n`,
    messages: {
      ru: { MATH_CHANGE_TITLE: "изменить %1 на %2" },
      "pt-br": { MATH_CHANGE_TITLE: "alterar %1 por %2" },
    },
    docs: {
      ru: { description: "Прибавляет число к переменной. Отрицательное число отнимает." },
      "pt-br": { description: "Soma um número à variável. Um número negativo subtrai." },
    },
    examples: [
      {
        blocks: [
          { type: "variables_set", fields: { VAR: { name: "x" } }, inputs: { VALUE: shadowNumber(0) } },
          { type: "math_change", fields: { VAR: { name: "x" } }, inputs: { DELTA: shadowNumber(2) } },
          // A variable named like an mc function gets another name
          { type: "variables_set", fields: { VAR: { name: "place" } }, inputs: { VALUE: get("x") } },
        ],
        python: "x = 0\nx += 2\nplace2 = x\nyield\n",
      },
    ],
  }),
];
