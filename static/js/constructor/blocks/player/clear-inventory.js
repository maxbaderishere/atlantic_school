// "Clear my inventory": mc.clear_inventory(), everything out, armour included.

import { defineBlock } from "../../define.js";

export default defineBlock({
  type: "mc_clear_inventory",
  category: "player",
  order: 80,
  python: ["clear_inventory"],
  definition: {
    message0: "%{BKY_MC_CLEAR_INVENTORY}",
    previousStatement: null,
    nextStatement: null,
  },
  generator: () => "clear_inventory()\n",
  messages: {
    ru: { MC_CLEAR_INVENTORY: "очистить мой инвентарь" },
    "pt-br": { MC_CLEAR_INVENTORY: "limpar meu inventário" },
  },
  docs: {
    ru: { description: "Убирает все предметы из твоего инвентаря, и броню тоже." },
    "pt-br": { description: "Tira todos os itens do seu inventário, a armadura também." },
  },
  examples: [{ blocks: [{ type: "mc_clear_inventory" }], python: "clear_inventory()\nyield\n" }],
});
