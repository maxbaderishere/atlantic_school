// "Remove from a list": the item with a number, or the first one equal to a value (atlantic_school._lists).

import { defineBlock, plug, shadowNumber } from "../../define.ts";
import type { BlocklyJson } from "../../define.ts";

/** Value of `BY` -> what the student reads. */
const BY = {
  NUMBER: { ru: "элемент номер", "pt-br": "o item número" },
  VALUE: { ru: "элемент, равный", "pt-br": "o item igual a" },
};

const LIST: BlocklyJson = {
  type: "variables_set",
  fields: { VAR: { name: "список" } },
  inputs: {
    VALUE: plug({
      type: "lists_create_with",
      extraState: { itemCount: 3 },
      inputs: { ADD0: shadowNumber(1), ADD1: shadowNumber(2), ADD2: shadowNumber(3) },
    }),
  },
};
const SHOW: BlocklyJson = {
  type: "mc_message",
  inputs: { TEXT: plug({ type: "variables_get", fields: { VAR: { name: "список" } } }) },
};
const remove = (by: string, item: number): BlocklyJson => ({
  type: "mc_list_remove",
  fields: { BY: by },
  inputs: {
    LIST: plug({ type: "variables_get", fields: { VAR: { name: "список" } } }),
    ITEM: shadowNumber(item),
  },
});

export default defineBlock({
  type: "mc_list_remove",
  category: "lists",
  order: 90,
  definition: ({ locale }) => ({
    message0: "%{BKY_MC_LIST_REMOVE}",
    args0: [
      { type: "input_value", name: "LIST", check: "Array" },
      {
        type: "field_dropdown",
        name: "BY",
        options: Object.entries(BY).map(([value, name]) => [name[locale], value]),
      },
      { type: "input_value", name: "ITEM" },
    ],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
  }),
  generator: (block, g) => {
    g.lists();
    const list = g.value(block, "LIST", g.Order.NONE, "[]");
    const item = g.value(block, "ITEM", g.Order.NONE, "None");
    const call = block.getFieldValue("BY") === "VALUE" ? "list_remove_value" : "list_remove";
    return `${call}(${list}, ${item})\n`;
  },
  toolbox: { fields: { BY: "NUMBER" }, inputs: { ITEM: shadowNumber(1) } },
  messages: {
    ru: { MC_LIST_REMOVE: "удалить из %1 %2 %3" },
    "pt-br": { MC_LIST_REMOVE: "remover de %1 %2 %3" },
  },
  docs: {
    ru: {
      description:
        "Удаляет из списка элемент с этим номером или первый элемент, равный значению. Первый элемент — номер 1.",
      args: { LIST: "список", ITEM: "номер или значение", BY: "удалить по номеру или по значению" },
    },
    "pt-br": {
      description:
        "Remove da lista o item com esse número ou o primeiro item igual ao valor. O primeiro item é o número 1.",
      args: { LIST: "lista", ITEM: "número ou valor", BY: "remover pelo número ou pelo valor" },
    },
  },
  examples: [
    {
      blocks: [LIST, remove("NUMBER", 2), SHOW],
      python: "список = [1, 2, 3]\nlist_remove(список, 2)\nmessage(список)\nyield\n",
    },
    {
      blocks: [LIST, remove("VALUE", 3), SHOW],
      python: "список = [1, 2, 3]\nlist_remove_value(список, 3)\nmessage(список)\nyield\n",
    },
  ],
});
