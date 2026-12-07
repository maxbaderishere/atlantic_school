// "Item N of a list": numbers start at 1 (atlantic_school._lists).

import { defineBlock, plug, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_list_item",
  category: "lists",
  order: 30,
  definition: {
    message0: "%{BKY_MC_LIST_ITEM}",
    args0: [
      { type: "input_value", name: "INDEX", check: "Number" },
      { type: "input_value", name: "LIST", check: "Array" },
    ],
    inputsInline: true,
    output: null,
  },
  generator: (block, g) => {
    g.lists();
    const list = g.value(block, "LIST", g.Order.NONE, "[]");
    const index = g.value(block, "INDEX", g.Order.NONE, "1");
    return [`list_item(${list}, ${index})`, g.Order.FUNCTION_CALL];
  },
  toolbox: { inputs: { INDEX: shadowNumber(1) } },
  messages: {
    ru: { MC_LIST_ITEM: "элемент %1 из %2" },
    "pt-br": { MC_LIST_ITEM: "item %1 de %2" },
  },
  docs: {
    ru: {
      description: "Элемент списка по номеру. Первый элемент — номер 1.",
      args: { INDEX: "номер элемента", LIST: "список" },
    },
    "pt-br": {
      description: "O item da lista pelo número. O primeiro item é o número 1.",
      args: { INDEX: "número do item", LIST: "lista" },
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
              type: "mc_list_item",
              inputs: {
                INDEX: shadowNumber(1),
                LIST: plug({ type: "variables_get", fields: { VAR: { name: "список" } } }),
              },
            }),
          },
        },
      ],
      python: "список = [1, 2, 3]\nmessage(list_item(список, 1))\nyield\n",
    },
  ],
});
