// "Replace an item of a list": the item with that number gets a new value (atlantic_school._lists).

import { defineBlock, plug, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_list_set",
  category: "lists",
  order: 80,
  definition: {
    message0: "%{BKY_MC_LIST_SET}",
    args0: [
      { type: "input_value", name: "LIST", check: "Array" },
      { type: "input_value", name: "INDEX", check: "Number" },
      { type: "input_value", name: "ITEM" },
    ],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
  },
  generator: (block, g) => {
    g.lists();
    const list = g.value(block, "LIST", g.Order.NONE, "[]");
    const index = g.value(block, "INDEX", g.Order.NONE, "1");
    const item = g.value(block, "ITEM", g.Order.NONE, "None");
    return `list_set(${list}, ${index}, ${item})\n`;
  },
  toolbox: { inputs: { INDEX: shadowNumber(1), ITEM: shadowNumber(1) } },
  messages: {
    ru: { MC_LIST_SET: "заменить в %1 элемент %2 на %3" },
    "pt-br": { MC_LIST_SET: "trocar em %1 o item %2 por %3" },
  },
  docs: {
    ru: {
      description: "Заменяет элемент списка с этим номером на новое значение. Первый элемент — номер 1.",
      args: { LIST: "список", INDEX: "номер элемента", ITEM: "новое значение" },
    },
    "pt-br": {
      description: "Troca o item da lista com esse número por um novo valor. O primeiro item é o número 1.",
      args: { LIST: "lista", INDEX: "número do item", ITEM: "novo valor" },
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
          type: "mc_list_set",
          inputs: {
            LIST: plug({ type: "variables_get", fields: { VAR: { name: "список" } } }),
            INDEX: shadowNumber(2),
            ITEM: shadowNumber(9),
          },
        },
        {
          type: "mc_message",
          inputs: { TEXT: plug({ type: "variables_get", fields: { VAR: { name: "список" } } }) },
        },
      ],
      python: "список = [1, 2, 3]\nlist_set(список, 2, 9)\nmessage(список)\nyield\n",
    },
  ],
});
