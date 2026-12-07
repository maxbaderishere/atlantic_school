// mc_logic_lt: a < b. The comparison has its own block, no dropdown.

import { defineBlock, plug, shadowNumber, shadowText } from "../../define.ts";

export default defineBlock({
  type: "mc_logic_lt",
  category: "logic",
  order: 22,
  definition: {
    message0: "%{BKY_MC_LOGIC_LT}",
    args0: [
      { type: "input_value", name: "A" },
      { type: "input_value", name: "B" },
    ],
    inputsInline: true,
    output: "Boolean",
  },
  generator: (block, g) => {
    const order = g.Order.RELATIONAL;
    return [`${g.value(block, "A", order)} < ${g.value(block, "B", order)}`, order];
  },
  messages: {
    ru: { MC_LOGIC_LT: "%1 < %2" },
    "pt-br": { MC_LOGIC_LT: "%1 < %2" },
  },
  docs: {
    ru: {
      description: "Верно, когда первое число меньше второго: 1 < 2.",
      args: { A: "первое значение", B: "второе значение" },
    },
    "pt-br": {
      description: "Verdadeiro quando o primeiro número é menor que o segundo: 1 < 2.",
      args: { A: "primeiro valor", B: "segundo valor" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "controls_if",
          inputs: {
            IF0: plug({ type: "mc_logic_lt", inputs: { A: shadowNumber(1), B: shadowNumber(2) } }),
            DO0: plug({ type: "mc_message", inputs: { TEXT: shadowText("yes") } }),
          },
        },
      ],
      python: 'if 1 < 2:\n    message("yes")\n    yield\n',
    },
  ],
});
