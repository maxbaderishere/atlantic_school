// mc_math_round: round to the nearest whole number, halves go up (as Math.round in Scratch).
// Not Python's round(): it is banker's, round(2.5) == 2.

import { defineBlock, plug, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_math_round",
  category: "math",
  order: 47,
  definition: {
    message0: "%{BKY_MC_MATH_ROUND}",
    args0: [{ type: "input_value", name: "NUM", check: "Number" }],
    inputsInline: true,
    output: "Number",
  },
  generator: (block, g) => {
    g.addImport("math");
    return [`math.floor(${g.value(block, "NUM", g.Order.ADDITIVE)} + 0.5)`, g.Order.FUNCTION_CALL];
  },
  toolbox: { inputs: { NUM: shadowNumber(2.5) } },
  messages: {
    ru: { MC_MATH_ROUND: "округлить %1" },
    "pt-br": { MC_MATH_ROUND: "arredondar %1" },
  },
  docs: {
    ru: {
      description: "Округляет до ближайшего целого: 2.5 → 3, 2.4 → 2.",
      args: { NUM: "число" },
    },
    "pt-br": {
      description: "Arredonda para o inteiro mais próximo: 2.5 → 3, 2.4 → 2.",
      args: { NUM: "número" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_message",
          inputs: {
            TEXT: plug({ type: "mc_math_round", inputs: { NUM: shadowNumber(2.5) } }),
          },
        },
      ],
      python: "message(math.floor(2.5 + 0.5))\nyield\n",
    },
  ],
});
