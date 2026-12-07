// mc_logic_eq: a = b. The comparison has its own block, no dropdown.

import { defineBlock, plug, shadowNumber, shadowText } from "../../define.ts";

export default defineBlock({
  type: "mc_logic_eq",
  category: "logic",
  order: 20,
  definition: {
    message0: "%{BKY_MC_LOGIC_EQ}",
    args0: [
      { type: "input_value", name: "A" },
      { type: "input_value", name: "B" },
    ],
    inputsInline: true,
    output: "Boolean",
  },
  generator: (block, g) => {
    const order = g.Order.RELATIONAL;
    return [`${g.value(block, "A", order)} == ${g.value(block, "B", order)}`, order];
  },
  messages: {
    ru: { MC_LOGIC_EQ: "%1 = %2" },
    "pt-br": { MC_LOGIC_EQ: "%1 = %2" },
  },
  docs: {
    ru: {
      description:
        "Сравнивает два значения: равно ли первое второму. Работает и для чисел, и для текста: 3 = 3, get_block = «воздух».",
      args: { A: "первое значение", B: "второе значение" },
    },
    "pt-br": {
      description:
        "Compara dois valores: o primeiro é igual ao segundo? Vale para números e para texto: 3 = 3.",
      args: { A: "primeiro valor", B: "segundo valor" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "controls_if",
          inputs: {
            IF0: plug({ type: "mc_logic_eq", inputs: { A: shadowNumber(3), B: shadowNumber(3) } }),
            DO0: plug({ type: "mc_message", inputs: { TEXT: shadowText("yes") } }),
          },
        },
      ],
      python: 'if 3 == 3:\n    message("yes")\n    yield\n',
    },
  ],
});
