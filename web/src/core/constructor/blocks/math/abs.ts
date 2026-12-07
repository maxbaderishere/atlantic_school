// mc_math_abs: absolute value. abs() rather than math.fabs, so a whole number stays whole.

import { defineBlock, plug, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_math_abs",
  category: "math",
  order: 40,
  definition: {
    message0: "%{BKY_MC_MATH_ABS}",
    args0: [{ type: "input_value", name: "NUM", check: "Number" }],
    inputsInline: true,
    output: "Number",
  },
  generator: (block, g) => {
    return [`abs(${g.value(block, "NUM")})`, g.Order.FUNCTION_CALL];
  },
  toolbox: { inputs: { NUM: shadowNumber(-5) } },
  messages: {
    ru: { MC_MATH_ABS: "модуль %1" },
    "pt-br": { MC_MATH_ABS: "módulo de %1" },
  },
  docs: {
    ru: {
      description: "Модуль числа, то есть число без минуса: модуль −5 = 5.",
      args: { NUM: "число" },
    },
    "pt-br": {
      description: "Valor absoluto, o número sem o sinal de menos: módulo de −5 = 5.",
      args: { NUM: "número" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_message",
          inputs: {
            TEXT: plug({ type: "mc_math_abs", inputs: { NUM: shadowNumber(-5) } }),
          },
        },
      ],
      python: "message(abs(-5))\nyield\n",
    },
  ],
});
