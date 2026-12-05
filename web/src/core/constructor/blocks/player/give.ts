// "Give me": mc.give(item, count), into the student's own inventory; extra drops at their feet.

import { defineBlock, shadowMaterial, shadowNumber } from "../../define.ts";
import { shadowItem } from "../world/item.ts";

export default defineBlock({
  type: "mc_give",
  category: "player",
  order: 70,
  python: ["give"],
  definition: {
    message0: "%{BKY_MC_GIVE}",
    args0: [
      { type: "input_value", name: "COUNT", check: "Number" },
      { type: "input_value", name: "ITEM", check: "String" },
    ],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
  },
  generator: (block, g) => {
    const item = g.value(block, "ITEM", g.Order.NONE, '"diamond"');
    const count = g.value(block, "COUNT", g.Order.NONE, "1");
    return `give(${item}, ${count})\n`;
  },
  toolbox: { inputs: { COUNT: shadowNumber(1), ITEM: shadowItem("diamond") } },
  messages: {
    ru: { MC_GIVE: "дать мне %1 шт. %2" },
    "pt-br": { MC_GIVE: "me dar %1 de %2" },
  },
  docs: {
    ru: {
      description:
        "Кладёт предметы тебе в инвентарь, не больше 64 за раз. Что не влезло, падает под ноги. " +
        "Командные блоки, порталы и яйца призыва получить нельзя.",
      args: { COUNT: "сколько штук", ITEM: "какой предмет" },
    },
    "pt-br": {
      description:
        "Coloca itens no seu inventário, até 64 de uma vez. O que não couber cai aos seus pés. " +
        "Blocos de comando, portais e ovos de geração não podem ser dados.",
      args: { COUNT: "quantos", ITEM: "que item" },
    },
  },
  examples: [
    {
      blocks: [{ type: "mc_give", inputs: { COUNT: shadowNumber(5), ITEM: shadowItem("diamond") } }],
      python: 'give("diamond", 5)\nyield\n',
    },
    {
      blocks: [{ type: "mc_give", inputs: { COUNT: shadowNumber(64), ITEM: shadowMaterial("oak_planks") } }],
      python: 'give("oak_planks", 64)\nyield\n',
    },
  ],
});
