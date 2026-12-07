// "Create an empty list": []. Items come from the "add" block, so there is no gear.

import { defineBlock, plug, shadowNumber } from "../../define.js";

const LIST = { type: "variables_get", fields: { VAR: { name: "список" } } };

/**
 * Example blocks: the variable `список` is an empty list, then each item is added to its end.
 * @param {...number} items Numbers to add, in order.
 * @returns {object[]} Blocks for an example's `blocks`.
 */
export const filledList = (...items) => [
  {
    type: "variables_set",
    fields: { VAR: { name: "список" } },
    inputs: { VALUE: plug({ type: "mc_list_empty" }) },
  },
  ...items.map((item) => ({
    type: "mc_list_append",
    inputs: { ITEM: shadowNumber(item), LIST: plug(LIST) },
  })),
];

/**
 * Python that `filledList(...items)` generates.
 * @param {...number} items The same numbers.
 * @returns {string} The code lines.
 */
export const filledListPython = (...items) =>
  "список = []\n" + items.map((item) => `list_append(список, ${item})\n`).join("");

export default defineBlock({
  type: "mc_list_empty",
  category: "lists",
  order: 20,
  definition: {
    message0: "%{BKY_MC_LIST_EMPTY}",
    output: "Array",
  },
  generator: (block, g) => ["[]", g.Order.ATOMIC],
  messages: {
    ru: { MC_LIST_EMPTY: "создать пустой список" },
    "pt-br": { MC_LIST_EMPTY: "criar lista vazia" },
  },
  docs: {
    ru: { description: "Пустой список. Элементы добавляет блок «добавить»." },
    "pt-br": { description: "Uma lista vazia. Os itens entram pelo bloco «adicionar»." },
  },
  examples: [{
    blocks: [
      {
        type: "variables_set",
        fields: { VAR: { name: "список" } },
        inputs: { VALUE: plug({ type: "mc_list_empty" }) },
      },
      {
        type: "mc_message",
        inputs: { TEXT: plug({ type: "variables_get", fields: { VAR: { name: "список" } } }) },
      },
    ],
    python: "список = []\nmessage(список)\nyield\n",
  }],
});
