// mc_logic_neq: a ≠ b. The comparison has its own block, no dropdown.

import { defineBlock, plug, shadowNumber, shadowText } from "../../define.js";

export default defineBlock({
  type: "mc_logic_neq",
  category: "logic",
  order: 21,
  definition: {
    message0: "%{BKY_MC_LOGIC_NEQ}",
    args0: [
      { type: "input_value", name: "A" },
      { type: "input_value", name: "B" },
    ],
    inputsInline: true,
    output: "Boolean",
  },
  generator: (block, g) => {
    const order = g.Order.RELATIONAL;
    return [`${g.value(block, "A", order)} != ${g.value(block, "B", order)}`, order];
  },
  messages: {
    ru: { MC_LOGIC_NEQ: "%1 ≠ %2" },
    "pt-br": { MC_LOGIC_NEQ: "%1 ≠ %2" },
  },
  docs: {
    ru: {
      description: "Верно, когда два значения разные. Работает и для чисел, и для текста: 3 ≠ 4.",
      args: { A: "первое значение", B: "второе значение" },
    },
    "pt-br": {
      description: "Verdadeiro quando os dois valores são diferentes. Vale para números e para texto: 3 ≠ 4.",
      args: { A: "primeiro valor", B: "segundo valor" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "controls_if",
          inputs: {
            IF0: plug({ type: "mc_logic_neq", inputs: { A: shadowNumber(3), B: shadowNumber(4) } }),
            DO0: plug({ type: "mc_message", inputs: { TEXT: shadowText("yes") } }),
          },
        },
      ],
      python: 'if 3 != 4:\n    message("yes")\n    yield\n',
    },
  ],
});
