// "Remove from my inventory": mc.clear_inventory(item), only that item, wherever it lies.

import { defineBlock, shadowMaterial } from "../../define.ts";
import { shadowItem } from "../world/item.ts";

export default defineBlock({
  type: "mc_remove_item",
  category: "player",
  order: 90,
  python: ["clear_inventory"],
  definition: {
    message0: "%{BKY_MC_REMOVE_ITEM}",
    args0: [{ type: "input_value", name: "ITEM", check: "String" }],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
  },
  generator: (block, g) => `clear_inventory(${g.value(block, "ITEM", g.Order.NONE, '"dirt"')})\n`,
  toolbox: { inputs: { ITEM: shadowMaterial("dirt") } },
  messages: {
    ru: { MC_REMOVE_ITEM: "убрать из инвентаря все %1" },
    "pt-br": { MC_REMOVE_ITEM: "tirar do inventário todos os %1" },
  },
  docs: {
    ru: {
      description: "Убирает из твоего инвентаря все предметы этого вида, остальные не трогает.",
      args: { ITEM: "какой предмет" },
    },
    "pt-br": {
      description: "Tira do seu inventário todos os itens desse tipo; os outros ficam.",
      args: { ITEM: "que item" },
    },
  },
  examples: [
    {
      blocks: [{ type: "mc_remove_item", inputs: { ITEM: shadowMaterial("dirt") } }],
      python: 'clear_inventory("dirt")\nyield\n',
    },
    {
      blocks: [{ type: "mc_remove_item", inputs: { ITEM: shadowItem("arrow") } }],
      python: 'clear_inventory("arrow")\nyield\n',
    },
  ],
});
