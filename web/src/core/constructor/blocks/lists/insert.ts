// "Insert into a list at a place": the items from that place move one to the right (atlantic_school._lists).

import { defineBlock, plug, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_list_insert",
  category: "lists",
  order: 70,
  definition: {
    message0: "%{BKY_MC_LIST_INSERT}",
    args0: [
      { type: "input_value", name: "ITEM" },
      { type: "input_value", name: "LIST", check: "Array" },
      { type: "input_value", name: "INDEX", check: "Number" },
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
    return `list_insert(${list}, ${index}, ${item})\n`;
  },
  toolbox: { inputs: { ITEM: shadowNumber(1), INDEX: shadowNumber(1) } },
  messages: {
    ru: { MC_LIST_INSERT: "вставить %1 в %2 на место %3" },
    "pt-br": { MC_LIST_INSERT: "inserir %1 em %2 na posição %3" },
  },
  docs: {
    ru: {
      description:
        "Вставляет элемент в список на нужное место. Первое место — номер 1, остальные сдвигаются.",
      args: { ITEM: "что вставить", LIST: "список", INDEX: "номер места" },
    },
    "pt-br": {
      description:
        "Insere um item na lista na posição escolhida. A primeira posição é a número 1, os outros itens andam.",
      args: { ITEM: "o que inserir", LIST: "lista", INDEX: "número da posição" },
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
          type: "mc_list_insert",
          inputs: {
            ITEM: shadowNumber(0),
            LIST: plug({ type: "variables_get", fields: { VAR: { name: "список" } } }),
            INDEX: shadowNumber(1),
          },
        },
        {
          type: "mc_message",
          inputs: { TEXT: plug({ type: "variables_get", fields: { VAR: { name: "список" } } }) },
        },
      ],
      python: "список = [1, 2, 3]\nlist_insert(список, 1, 0)\nmessage(список)\nyield\n",
    },
  ],
});
