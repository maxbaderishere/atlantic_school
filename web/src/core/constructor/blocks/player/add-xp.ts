// "Add experience levels": mc.add_xp(levels); a negative number takes them away, down to 0.

import { defineBlock, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_add_xp",
  category: "player",
  order: 120,
  python: ["add_xp"],
  definition: {
    message0: "%{BKY_MC_ADD_XP}",
    args0: [{ type: "input_value", name: "LEVELS", check: "Number" }],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
  },
  generator: (block, g) => `add_xp(${g.value(block, "LEVELS", g.Order.NONE, "1")})\n`,
  toolbox: { inputs: { LEVELS: shadowNumber(1) } },
  messages: {
    ru: { MC_ADD_XP: "добавить мне %1 уровней опыта" },
    "pt-br": { MC_ADD_XP: "me dar %1 níveis de experiência" },
  },
  docs: {
    ru: {
      description:
        "Добавляет тебе уровни опыта, до 100 за раз. С минусом отнимает, но ниже 0 уровень не опустится.",
      args: { LEVELS: "сколько уровней" },
    },
    "pt-br": {
      description:
        "Dá níveis de experiência para você, até 100 de uma vez. Com menos tira, mas o nível não fica abaixo de 0.",
      args: { LEVELS: "quantos níveis" },
    },
  },
  examples: [
    { blocks: [{ type: "mc_add_xp", inputs: { LEVELS: shadowNumber(5) } }], python: "add_xp(5)\nyield\n" },
    { blocks: [{ type: "mc_add_xp", inputs: { LEVELS: shadowNumber(-3) } }], python: "add_xp(-3)\nyield\n" },
  ],
});
