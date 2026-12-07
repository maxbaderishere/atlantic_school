// "List contains an item": item in list.

import { defineBlock, plug, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_list_contains",
  category: "lists",
  order: 50,
  definition: {
    message0: "%{BKY_MC_LIST_CONTAINS}",
    args0: [
      { type: "input_value", name: "LIST", check: "Array" },
      { type: "input_value", name: "ITEM" },
    ],
    inputsInline: true,
    output: "Boolean",
  },
  generator: (block, g) => {
    const order = g.Order.RELATIONAL;
    return [`${g.value(block, "ITEM", order, "None")} in ${g.value(block, "LIST", order, "[]")}`, order];
  },
  toolbox: { inputs: { ITEM: shadowNumber(1) } },
  messages: {
    ru: { MC_LIST_CONTAINS: "%1 содержит %2" },
    "pt-br": { MC_LIST_CONTAINS: "%1 contém %2" },
  },
  docs: {
    ru: {
      description: "Верно, если такой элемент есть в списке.",
      args: { LIST: "список", ITEM: "что ищем" },
    },
    "pt-br": {
      description: "Verdadeiro se o item está na lista.",
      args: { LIST: "lista", ITEM: "o que procurar" },
    },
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
              type: "mc_list_contains",
              inputs: {
                LIST: plug({ type: "variables_get", fields: { VAR: { name: "список" } } }),
                ITEM: shadowNumber(2),
              },
            }),
          },
        },
      ],
      python: "список = [1, 2, 3]\nmessage(2 in список)\nyield\n",
    },
  ],
});
