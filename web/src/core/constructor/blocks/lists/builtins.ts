// Blockly's list block: "list of ..." with a gear for the number of items.

import { defineBlock, plug, shadowNumber } from "../../define.ts";

export default [
  defineBlock({
    type: "lists_create_with",
    category: "lists",
    order: 20,
    builtin: true,
    toolbox: [
      {
        extraState: { itemCount: 3 },
        inputs: { ADD0: shadowNumber(1), ADD1: shadowNumber(2), ADD2: shadowNumber(3) },
      },
      { extraState: { itemCount: 0 } },
    ],
    docs: {
      ru: {
        description: "Список из нескольких значений. Шестерёнка меняет число элементов. Номера идут с 1.",
      },
      "pt-br": {
        description:
          "Uma lista de vários valores. A engrenagem muda o número de itens. Os números começam em 1.",
      },
    },
    examples: [
      {
        blocks: [
          {
            type: "mc_message",
            inputs: {
              TEXT: plug({
                type: "lists_create_with",
                extraState: { itemCount: 3 },
                inputs: { ADD0: shadowNumber(1), ADD1: shadowNumber(2), ADD2: shadowNumber(3) },
              }),
            },
          },
        ],
        python: "message([1, 2, 3])\nyield\n",
      },
    ],
  }),
];
