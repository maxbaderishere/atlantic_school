// mc_logic_gte: a ≥ b. The comparison has its own block, no dropdown.

import { defineBlock, plug, shadowNumber, shadowText } from "../../define.js";

export default defineBlock({
  type: "mc_logic_gte",
  category: "logic",
  order: 25,
  definition: {
    message0: "%{BKY_MC_LOGIC_GTE}",
    args0: [
      { type: "input_value", name: "A" },
      { type: "input_value", name: "B" },
    ],
    inputsInline: true,
    output: "Boolean",
  },
  generator: (block, g) => {
    const order = g.Order.RELATIONAL;
    return [`${g.value(block, "A", order)} >= ${g.value(block, "B", order)}`, order];
  },
  messages: {
    ru: { MC_LOGIC_GTE: "%1 ≥ %2" },
    "pt-br": { MC_LOGIC_GTE: "%1 ≥ %2" },
  },
  docs: {
    ru: {
      description: "Верно, когда первое число больше второго или равно ему: 2 ≥ 2.",
      args: { A: "первое значение", B: "второе значение" },
    },
    "pt-br": {
      description: "Verdadeiro quando o primeiro número é maior ou igual ao segundo: 2 ≥ 2.",
      args: { A: "primeiro valor", B: "segundo valor" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "controls_if",
          inputs: {
            IF0: plug({ type: "mc_logic_gte", inputs: { A: shadowNumber(2), B: shadowNumber(2) } }),
            DO0: plug({ type: "mc_message", inputs: { TEXT: shadowText("yes") } }),
          },
        },
      ],
      python: 'if 2 >= 2:\n    message("yes")\n    yield\n',
    },
  ],
});
