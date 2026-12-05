// "Block by id": any Minecraft block, by the id the student types ("obsidian", "red_bed").

import { defineBlock, plug, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_material_id",
  category: "world",
  order: 50,
  definition: {
    message0: "%{BKY_MC_MATERIAL_ID}",
    args0: [{ type: "field_input", name: "ID", text: "crafting_table", spellcheck: false }],
    output: "String",
  },
  generator: (block, g) => [g.quote((block.getFieldValue("ID") as string).trim()), g.Order.ATOMIC],
  messages: {
    ru: { MC_MATERIAL_ID: "блок по id %1" },
    "pt-br": { MC_MATERIAL_ID: "bloco por id %1" },
  },
  docs: {
    ru: {
      description: "Любой блок Minecraft по его id, например crafting_table или red_bed.",
      args: { ID: "id блока" },
    },
    "pt-br": {
      description: "Qualquer bloco do Minecraft pelo id, por exemplo crafting_table ou red_bed.",
      args: { ID: "id do bloco" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_place",
          inputs: {
            BLOCK: plug({ type: "mc_material_id", fields: { ID: " red_bed " } }),
            X: shadowNumber(0),
            Y: shadowNumber(64),
            Z: shadowNumber(0),
          },
        },
      ],
      python: 'place(0, 64, 0, "red_bed")\nyield\n',
    },
  ],
});
