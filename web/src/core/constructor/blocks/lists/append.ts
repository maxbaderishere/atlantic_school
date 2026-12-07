// "Add to the end of a list": the list grows by one item (atlantic_school._lists).

import { defineBlock, plug, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_list_append",
  category: "lists",
  order: 60,
  definition: {
    message0: "%{BKY_MC_LIST_APPEND}",
    args0: [
      { type: "input_value", name: "ITEM" },
      { type: "input_value", name: "LIST", check: "Array" },
    ],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
  },
  generator: (block, g) => {
    g.lists();
    const list = g.value(block, "LIST", g.Order.NONE, "[]");
    const item = g.value(block, "ITEM", g.Order.NONE, "None");
    return `list_append(${list}, ${item})\n`;
  },
  toolbox: { inputs: { ITEM: shadowNumber(1) } },
  messages: {
    ru: { MC_LIST_APPEND: "добавить %1 в конец %2" },
    "pt-br": { MC_LIST_APPEND: "adicionar %1 ao fim de %2" },
  },
  docs: {
    ru: {
      description: "Добавляет элемент в конец списка.",
      args: { ITEM: "что добавить", LIST: "список" },
    },
    "pt-br": {
      description: "Adiciona um item ao fim da lista.",
      args: { ITEM: "o que adicionar", LIST: "lista" },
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
          type: "mc_list_append",
          inputs: {
            ITEM: shadowNumber(4),
            LIST: plug({ type: "variables_get", fields: { VAR: { name: "список" } } }),
          },
        },
        {
          type: "mc_message",
          inputs: { TEXT: plug({ type: "variables_get", fields: { VAR: { name: "список" } } }) },
        },
      ],
      python: "список = [1, 2, 3]\nlist_append(список, 4)\nmessage(список)\nyield\n",
    },
  ],
});
