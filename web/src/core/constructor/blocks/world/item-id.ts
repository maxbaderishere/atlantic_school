// "Item by id": any Minecraft item, by the id the student types ("spyglass", "trident").

import { defineBlock, plug, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_item_id",
  category: "world",
  order: 70,
  definition: {
    message0: "%{BKY_MC_ITEM_ID}",
    args0: [{ type: "field_input", name: "ID", text: "spyglass", spellcheck: false }],
    output: "String",
  },
  generator: (block, g) => [g.quote((block.getFieldValue("ID") as string).trim()), g.Order.ATOMIC],
  messages: {
    ru: { MC_ITEM_ID: "предмет по id %1" },
    "pt-br": { MC_ITEM_ID: "item por id %1" },
  },
  docs: {
    ru: {
      description: "Любой предмет Minecraft по его id, например spyglass или trident.",
      args: { ID: "id предмета" },
    },
    "pt-br": {
      description: "Qualquer item do Minecraft pelo id, por exemplo spyglass ou trident.",
      args: { ID: "id do item" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_give",
          inputs: { COUNT: shadowNumber(1), ITEM: plug({ type: "mc_item_id", fields: { ID: " trident " } }) },
        },
      ],
      python: 'give("trident", 1)\nyield\n',
    },
  ],
});
