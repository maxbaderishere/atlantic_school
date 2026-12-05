// "My experience level": mc.get_xp(), the green number above the hotbar.

import { defineBlock, plug, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_xp_level",
  category: "player",
  order: 110,
  python: ["get_xp"],
  definition: {
    message0: "%{BKY_MC_XP_LEVEL}",
    output: "Number",
  },
  generator: (block, g) => ["get_xp()", g.Order.FUNCTION_CALL],
  messages: {
    ru: { MC_XP_LEVEL: "мой уровень опыта" },
    "pt-br": { MC_XP_LEVEL: "meu nível de experiência" },
  },
  docs: {
    ru: { description: "Твой уровень опыта: зелёная цифра над хотбаром." },
    "pt-br": { description: "O seu nível de experiência: o número verde acima da barra de itens." },
  },
  examples: [
    {
      blocks: [
        {
          type: "controls_if",
          inputs: {
            IF0: plug({
              type: "logic_compare",
              fields: { OP: "GTE" },
              inputs: { A: plug({ type: "mc_xp_level" }), B: shadowNumber(10) },
            }),
            DO0: plug({ type: "mc_add_xp", inputs: { LEVELS: shadowNumber(-10) } }),
          },
        },
      ],
      python: "if get_xp() >= 10:\n    add_xp(-10)\n    yield\n",
    },
  ],
});
