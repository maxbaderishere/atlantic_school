// mc_math_multiply: a × b. The operator has its own block, no dropdown.

import { defineBlock, plug, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_math_multiply",
  category: "math",
  order: 22,
  definition: {
    message0: "%{BKY_MC_MATH_MULTIPLY}",
    args0: [
      { type: "input_value", name: "A", check: "Number" },
      { type: "input_value", name: "B", check: "Number" },
    ],
    inputsInline: true,
    output: "Number",
  },
  generator: (block, g) => {
    const order = g.Order.MULTIPLICATIVE;
    return [`${g.value(block, "A", order)} * ${g.value(block, "B", order)}`, order];
  },
  toolbox: { inputs: { A: shadowNumber(1), B: shadowNumber(1) } },
  messages: {
    ru: { MC_MATH_MULTIPLY: "%1 × %2" },
    "pt-br": { MC_MATH_MULTIPLY: "%1 × %2" },
  },
  docs: {
    ru: {
      description: "Умножает два числа: 2 × 3 = 6.",
      args: { A: "первое число", B: "второе число" },
    },
    "pt-br": {
      description: "Multiplica dois números: 2 × 3 = 6.",
      args: { A: "primeiro número", B: "segundo número" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_message",
          inputs: {
            TEXT: plug({
              type: "mc_math_multiply",
              inputs: {
                A: plug({ type: "mc_math_add", inputs: { A: shadowNumber(1), B: shadowNumber(2) } }),
                B: shadowNumber(3),
              },
            }),
          },
        },
      ],
      python: "message((1 + 2) * 3)\nyield\n",
    },
  ],
});
