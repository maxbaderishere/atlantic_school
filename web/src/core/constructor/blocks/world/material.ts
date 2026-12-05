// "Block type": a popular block picked from the list in shared/materials.js, as its short id.

import { defineBlock, shadowMaterial, shadowNumber } from "../../define.ts";
import { MATERIALS } from "../../../shared/materials.ts";

export default defineBlock({
  type: "mc_material",
  category: "world",
  order: 40,
  definition: ({ locale }) => ({
    message0: "%1",
    args0: [
      {
        type: "field_dropdown",
        name: "MATERIAL",
        options: MATERIALS.map((material) => [material.name[locale], material.id]),
      },
    ],
    output: "String",
  }),
  generator: (block, g) => [g.quote(block.getFieldValue("MATERIAL") as string), g.Order.ATOMIC],
  docs: {
    ru: { description: "Тип блока из списка популярных. Другой блок — через «блок по id»." },
    "pt-br": { description: "Tipo de bloco da lista dos populares. Outro bloco — use «bloco por id»." },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_place",
          inputs: {
            BLOCK: shadowMaterial("diamond_block"),
            X: shadowNumber(1),
            Y: shadowNumber(2),
            Z: shadowNumber(3),
          },
        },
      ],
      python: 'place(1, 2, 3, "diamond_block")\nyield\n',
    },
  ],
});
