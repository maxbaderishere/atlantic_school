// "Item": a popular item picked from the list in shared/items.js, as its short id.

import { defineBlock, shadowNumber } from "../../define.js";
import { ITEMS } from "../../../shared/items.js";

/**
 * An item the student can change in place.
 * @param {string} id Short id from shared/items.js.
 * @returns {object}
 */
export function shadowItem(id) {
  return { shadow: { type: "mc_item", fields: { ITEM: id } } };
}

export default defineBlock({
  type: "mc_item",
  category: "world",
  order: 60,
  definition: ({ locale }) => ({
    message0: "%1",
    args0: [{
      type: "field_dropdown",
      name: "ITEM",
      options: ITEMS.map((item) => [item.name[locale], item.id]),
    }],
    output: "String",
  }),
  generator: (block, g) => [g.quote(block.getFieldValue("ITEM")), g.Order.ATOMIC],
  docs: {
    ru: { description: "Предмет из списка популярных. Другой предмет — через «предмет по id». Блоки тоже предметы." },
    "pt-br": { description: "Item da lista dos populares. Outro item — use «item por id». Blocos também são itens." },
  },
  examples: [
    {
      blocks: [{ type: "mc_give", inputs: { COUNT: shadowNumber(3), ITEM: shadowItem("golden_apple") } }],
      python: 'give("golden_apple", 3)\nyield\n',
    },
  ],
});
