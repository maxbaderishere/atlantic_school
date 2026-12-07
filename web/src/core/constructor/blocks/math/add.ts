// mc_math_add: a + b. The operator has its own block, no dropdown.

import { defineBlock, plug, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_math_add",
  category: "math",
  order: 20,
  definition: {
    message0: "%{BKY_MC_MATH_ADD}",
    args0: [
      { type: "input_value", name: "A", check: "Number" },
      { type: "input_value", name: "B", check: "Number" },
    ],
    inputsInline: true,
    output: "Number",
  },
  generator: (block, g) => {
    const order = g.Order.ADDITIVE;
    return [`${g.value(block, "A", order)} + ${g.value(block, "B", order)}`, order];
  },
  toolbox: { inputs: { A: shadowNumber(1), B: shadowNumber(1) } },
  messages: {
    ru: { MC_MATH_ADD: "%1 + %2" },
    "pt-br": { MC_MATH_ADD: "%1 + %2" },
  },
  docs: {
    ru: {
      description: "Складывает два числа: 1 + 2 = 3.",
      args: { A: "первое число", B: "второе число" },
    },
    "pt-br": {
      description: "Soma dois números: 1 + 2 = 3.",
      args: { A: "primeiro número", B: "segundo número" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_message",
          inputs: {
            TEXT: plug({ type: "mc_math_add", inputs: { A: shadowNumber(1), B: shadowNumber(2) } }),
          },
        },
      ],
      python: "message(1 + 2)\nyield\n",
    },
  ],
});
