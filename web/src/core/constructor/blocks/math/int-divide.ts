// Whole-number division, a // b: Blockly has no block for it. 7 ÷ 2 gives 3.5, 7 // 2 gives 3.

import { defineBlock, plug, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_int_divide",
  category: "math",
  order: 25,
  definition: {
    message0: "%{BKY_MC_INT_DIVIDE}",
    args0: [
      { type: "input_value", name: "A", check: "Number" },
      { type: "input_value", name: "B", check: "Number" },
    ],
    inputsInline: true,
    output: "Number",
  },
  generator: (block, g) => {
    const order = g.Order.MULTIPLICATIVE;
    return [`${g.value(block, "A", order)} // ${g.value(block, "B", order)}`, order];
  },
  toolbox: { inputs: { A: shadowNumber(7), B: shadowNumber(2) } },
  messages: {
    ru: { MC_INT_DIVIDE: "%1 ÷ %2 нацело" },
    "pt-br": { MC_INT_DIVIDE: "%1 ÷ %2 inteiro" },
  },
  docs: {
    ru: {
      description: "Делит и отбрасывает дробную часть: 7 ÷ 2 нацело = 3. В Python это //.",
      args: { A: "что делим", B: "на что делим" },
    },
    "pt-br": {
      description: "Divide e descarta a parte fracionária: 7 ÷ 2 inteiro = 3. Em Python é //.",
      args: { A: "o que dividir", B: "por quanto dividir" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_message",
          inputs: {
            TEXT: plug({
              type: "mc_int_divide",
              inputs: {
                A: plug({
                  type: "math_arithmetic",
                  fields: { OP: "ADD" },
                  inputs: { A: shadowNumber(10), B: shadowNumber(5) },
                }),
                B: shadowNumber(2),
              },
            }),
          },
        },
      ],
      python: "message((10 + 5) // 2)\nyield\n",
    },
  ],
});
