// mc_math_negate: the number with the opposite sign.

import { defineBlock, plug, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_math_negate",
  category: "math",
  order: 42,
  definition: {
    message0: "%{BKY_MC_MATH_NEGATE}",
    args0: [{ type: "input_value", name: "NUM", check: "Number" }],
    inputsInline: true,
    output: "Number",
  },
  generator: (block, g) => {
    return [`-${g.value(block, "NUM", g.Order.UNARY_SIGN)}`, g.Order.UNARY_SIGN];
  },
  toolbox: { inputs: { NUM: shadowNumber(5) } },
  messages: {
    ru: { MC_MATH_NEGATE: "− %1" },
    "pt-br": { MC_MATH_NEGATE: "− %1" },
  },
  docs: {
    ru: {
      description: "Меняет знак числа: − 5 = −5, а − (−5) = 5.",
      args: { NUM: "число" },
    },
    "pt-br": {
      description: "Troca o sinal do número: − 5 = −5, e − (−5) = 5.",
      args: { NUM: "número" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_message",
          inputs: {
            TEXT: plug({
              type: "mc_math_negate",
              inputs: {
                NUM: plug({ type: "mc_math_add", inputs: { A: shadowNumber(1), B: shadowNumber(2) } }),
              },
            }),
          },
        },
      ],
      python: "message(-(1 + 2))\nyield\n",
    },
    {
      blocks: [
        {
          type: "mc_message",
          inputs: {
            TEXT: plug({ type: "mc_math_negate", inputs: { NUM: shadowNumber(-5) } }),
          },
        },
      ],
      python: "message(-(-5))\nyield\n",
    },
  ],
});
