// mc_math_subtract: a − b. The operator has its own block, no dropdown.

import { defineBlock, plug, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_math_subtract",
  category: "math",
  order: 21,
  definition: {
    message0: "%{BKY_MC_MATH_SUBTRACT}",
    args0: [
      { type: "input_value", name: "A", check: "Number" },
      { type: "input_value", name: "B", check: "Number" },
    ],
    inputsInline: true,
    output: "Number",
  },
  generator: (block, g) => {
    const order = g.Order.ADDITIVE;
    return [`${g.value(block, "A", order)} - ${g.value(block, "B", order)}`, order];
  },
  toolbox: { inputs: { A: shadowNumber(1), B: shadowNumber(1) } },
  messages: {
    ru: { MC_MATH_SUBTRACT: "%1 − %2" },
    "pt-br": { MC_MATH_SUBTRACT: "%1 − %2" },
  },
  docs: {
    ru: {
      description: "Вычитает второе число из первого: 5 − 2 = 3.",
      args: { A: "от чего отнимаем", B: "сколько отнимаем" },
    },
    "pt-br": {
      description: "Subtrai o segundo número do primeiro: 5 − 2 = 3.",
      args: { A: "de quanto subtrair", B: "quanto subtrair" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_message",
          inputs: {
            TEXT: plug({
              type: "mc_math_subtract",
              inputs: {
                A: shadowNumber(5),
                B: plug({ type: "mc_math_subtract", inputs: { A: shadowNumber(3), B: shadowNumber(1) } }),
              },
            }),
          },
        },
      ],
      python: "message(5 - (3 - 1))\nyield\n",
    },
  ],
});
