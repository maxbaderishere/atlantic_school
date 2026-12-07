// mc_math_sqrt: square root. The code imports math itself.

import { defineBlock, plug, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_math_sqrt",
  category: "math",
  order: 41,
  definition: {
    message0: "%{BKY_MC_MATH_SQRT}",
    args0: [{ type: "input_value", name: "NUM", check: "Number" }],
    inputsInline: true,
    output: "Number",
  },
  generator: (block, g) => {
    g.addImport("math");
    return [`math.sqrt(${g.value(block, "NUM")})`, g.Order.FUNCTION_CALL];
  },
  toolbox: { inputs: { NUM: shadowNumber(9) } },
  messages: {
    ru: { MC_MATH_SQRT: "корень %1" },
    "pt-br": { MC_MATH_SQRT: "raiz de %1" },
  },
  docs: {
    ru: {
      description: "Квадратный корень: корень 9 = 3. Результат — дробное число (3.0).",
      args: { NUM: "число" },
    },
    "pt-br": {
      description: "Raiz quadrada: raiz de 9 = 3. O resultado é fracionário (3.0).",
      args: { NUM: "número" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_message",
          inputs: {
            TEXT: plug({ type: "mc_math_sqrt", inputs: { NUM: shadowNumber(9) } }),
          },
        },
      ],
      python: "message(math.sqrt(9))\nyield\n",
    },
  ],
});
