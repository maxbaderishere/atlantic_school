// mc_logic_and: a и b. The operator has its own block, no dropdown.

import { defineBlock, plug, shadowNumber, shadowText } from "../../define.js";

export default defineBlock({
  type: "mc_logic_and",
  category: "logic",
  order: 30,
  definition: {
    message0: "%{BKY_MC_LOGIC_AND}",
    args0: [
      { type: "input_value", name: "A", check: "Boolean" },
      { type: "input_value", name: "B", check: "Boolean" },
    ],
    inputsInline: true,
    output: "Boolean",
  },
  // Like Blockly's own and/or block: an empty input is True, both empty are False
  generator: (block, g) => {
    const order = g.Order.LOGICAL_AND;
    let a = g.value(block, "A", order, "");
    let b = g.value(block, "B", order, "");
    if (!a && !b) {
      a = "False";
      b = "False";
    } else {
      a = a || "True";
      b = b || "True";
    }
    return [`${a} and ${b}`, order];
  },
  messages: {
    ru: { MC_LOGIC_AND: "%1 и %2" },
    "pt-br": { MC_LOGIC_AND: "%1 e %2" },
  },
  docs: {
    ru: {
      description: "Верно, когда верны оба условия.",
      args: { A: "первое условие", B: "второе условие" },
    },
    "pt-br": {
      description: "Verdadeiro quando as duas condições são verdadeiras.",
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
              type: "mc_logic_and",
              inputs: {
                A: plug({ type: "mc_logic_gt", inputs: { A: shadowNumber(1), B: shadowNumber(0) } }),
                B: plug({ type: "mc_logic_lte", inputs: { A: shadowNumber(2), B: shadowNumber(0) } }),
              },
            }),
            DO0: plug({ type: "mc_message", inputs: { TEXT: shadowText("ok") } }),
          },
        },
      ],
      python: 'if 1 > 0 and 2 <= 0:\n    message("ok")\n    yield\n',
    },
  ],
});
