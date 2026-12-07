// mc_logic_or: a или b. The operator has its own block, no dropdown.

import { defineBlock, plug, shadowNumber, shadowText } from "../../define.ts";

export default defineBlock({
  type: "mc_logic_or",
  category: "logic",
  order: 31,
  definition: {
    message0: "%{BKY_MC_LOGIC_OR}",
    args0: [
      { type: "input_value", name: "A", check: "Boolean" },
      { type: "input_value", name: "B", check: "Boolean" },
    ],
    inputsInline: true,
    output: "Boolean",
  },
  // Like Blockly's own and/or block: an empty input is False, both empty are False
  generator: (block, g) => {
    const order = g.Order.LOGICAL_OR;
    let a = g.value(block, "A", order, "");
    let b = g.value(block, "B", order, "");
    if (!a && !b) {
      a = "False";
      b = "False";
    } else {
      a = a || "False";
      b = b || "False";
    }
    return [`${a} or ${b}`, order];
  },
  messages: {
    ru: { MC_LOGIC_OR: "%1 или %2" },
    "pt-br": { MC_LOGIC_OR: "%1 ou %2" },
  },
  docs: {
    ru: {
      description: "Верно, когда верно хотя бы одно из условий.",
      args: { A: "первое условие", B: "второе условие" },
    },
    "pt-br": {
      description: "Verdadeiro quando pelo menos uma das condições é verdadeira.",
      args: { A: "primeira condição", B: "segunda condição" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "controls_if",
          inputs: {
            IF0: plug({
              type: "mc_logic_or",
              inputs: {
                A: plug({ type: "mc_logic_gt", inputs: { A: shadowNumber(1), B: shadowNumber(0) } }),
                B: plug({ type: "mc_logic_lte", inputs: { A: shadowNumber(2), B: shadowNumber(0) } }),
              },
            }),
            DO0: plug({ type: "mc_message", inputs: { TEXT: shadowText("ok") } }),
          },
        },
      ],
      python: 'if 1 > 0 or 2 <= 0:\n    message("ok")\n    yield\n',
    },
  ],
});
