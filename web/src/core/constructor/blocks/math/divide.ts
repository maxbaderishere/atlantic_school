// mc_math_divide: a ÷ b. The operator has its own block, no dropdown.

import { defineBlock, plug, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_math_divide",
  category: "math",
  order: 23,
  definition: {
    message0: "%{BKY_MC_MATH_DIVIDE}",
    args0: [
      { type: "input_value", name: "A", check: "Number" },
      { type: "input_value", name: "B", check: "Number" },
    ],
    inputsInline: true,
    output: "Number",
  },
  generator: (block, g) => {
    const order = g.Order.MULTIPLICATIVE;
    return [`${g.value(block, "A", order)} / ${g.value(block, "B", order)}`, order];
  },
  toolbox: { inputs: { A: shadowNumber(7), B: shadowNumber(2) } },
  messages: {
    ru: { MC_MATH_DIVIDE: "%1 ÷ %2" },
    "pt-br": { MC_MATH_DIVIDE: "%1 ÷ %2" },
  },
  docs: {
    ru: {
      description: "Делит первое число на второе и даёт дробь: 7 ÷ 2 = 3.5. Целую часть даёт «нацело».",
      args: { A: "что делим", B: "на что делим" },
    },
    "pt-br": {
      description:
        "Divide o primeiro número pelo segundo e dá fração: 7 ÷ 2 = 3.5. A parte inteira vem do «inteiro».",
      args: { A: "o que dividir", B: "por quanto dividir" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_message",
          inputs: {
            TEXT: plug({ type: "mc_math_divide", inputs: { A: shadowNumber(7), B: shadowNumber(2) } }),
          },
        },
      ],
      python: "message(7 / 2)\nyield\n",
    },
  ],
});
