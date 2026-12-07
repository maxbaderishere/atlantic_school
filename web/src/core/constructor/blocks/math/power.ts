// mc_math_power: a ^ b. The operator has its own block, no dropdown.

import { defineBlock, plug, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_math_power",
  category: "math",
  order: 24,
  definition: {
    message0: "%{BKY_MC_MATH_POWER}",
    args0: [
      { type: "input_value", name: "A", check: "Number" },
      { type: "input_value", name: "B", check: "Number" },
    ],
    inputsInline: true,
    output: "Number",
  },
  generator: (block, g) => {
    const order = g.Order.EXPONENTIATION;
    return [`${g.value(block, "A", order)} ** ${g.value(block, "B", order)}`, order];
  },
  toolbox: { inputs: { A: shadowNumber(2), B: shadowNumber(3) } },
  messages: {
    ru: { MC_MATH_POWER: "%1 ^ %2" },
    "pt-br": { MC_MATH_POWER: "%1 ^ %2" },
  },
  docs: {
    ru: {
      description: "Возводит число в степень: 2 ^ 3 = 2 × 2 × 2 = 8.",
      args: { A: "число", B: "степень" },
    },
    "pt-br": {
      description: "Eleva o número a uma potência: 2 ^ 3 = 2 × 2 × 2 = 8.",
      args: { A: "número", B: "potência" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_message",
          inputs: {
            TEXT: plug({ type: "mc_math_power", inputs: { A: shadowNumber(-2), B: shadowNumber(2) } }),
          },
        },
      ],
      python: "message((-2) ** 2)\nyield\n",
    },
    {
      blocks: [
        {
          type: "mc_message",
          inputs: {
            TEXT: plug({
              type: "mc_math_power",
              inputs: {
                A: shadowNumber(2),
                B: plug({ type: "mc_math_power", inputs: { A: shadowNumber(3), B: shadowNumber(2) } }),
              },
            }),
          },
        },
      ],
      python: "message(2 ** (3 ** 2))\nyield\n",
    },
  ],
});
