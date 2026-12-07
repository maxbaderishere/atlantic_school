// "Length of a list": len(list).

import { defineBlock, plug, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_list_length",
  category: "lists",
  order: 40,
  definition: {
    message0: "%{BKY_MC_LIST_LENGTH}",
    args0: [{ type: "input_value", name: "LIST", check: "Array" }],
    inputsInline: true,
    output: "Number",
  },
  generator: (block, g) => [`len(${g.value(block, "LIST", g.Order.NONE, "[]")})`, g.Order.FUNCTION_CALL],
  messages: {
    ru: { MC_LIST_LENGTH: "длина %1" },
    "pt-br": { MC_LIST_LENGTH: "tamanho de %1" },
  },
  docs: {
    ru: { description: "Сколько элементов в списке.", args: { LIST: "список" } },
    "pt-br": { description: "Quantos itens tem na lista.", args: { LIST: "lista" } },
  },
  examples: [
    {
      blocks: [
        {
          type: "variables_set",
          fields: { VAR: { name: "список" } },
          inputs: {
            VALUE: plug({
              type: "lists_create_with",
              extraState: { itemCount: 3 },
              inputs: { ADD0: shadowNumber(1), ADD1: shadowNumber(2), ADD2: shadowNumber(3) },
            }),
          },
        },
        {
          type: "mc_message",
          inputs: {
            TEXT: plug({
              type: "mc_list_length",
              inputs: { LIST: plug({ type: "variables_get", fields: { VAR: { name: "список" } } }) },
            }),
          },
        },
      ],
      python: "список = [1, 2, 3]\nmessage(len(список))\nyield\n",
    },
  ],
});
