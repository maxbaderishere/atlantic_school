// "Clear all effects": mc.clear_effects(), every potion effect off the student's own player.

import { defineBlock } from "../../define.js";

export default defineBlock({
  type: "mc_clear_effects",
  category: "player",
  order: 140,
  python: ["clear_effects"],
  definition: {
    message0: "%{BKY_MC_CLEAR_EFFECTS}",
    previousStatement: null,
    nextStatement: null,
  },
  generator: () => "clear_effects()\n",
  messages: {
    ru: { MC_CLEAR_EFFECTS: "снять с меня все эффекты" },
    "pt-br": { MC_CLEAR_EFFECTS: "tirar todos os meus efeitos" },
  },
  docs: {
    ru: { description: "Снимает с тебя все эффекты зелий, как молоко." },
    "pt-br": { description: "Tira de você todos os efeitos de poção, como o leite." },
  },
  examples: [{ blocks: [{ type: "mc_clear_effects" }], python: "clear_effects()\nyield\n" }],
});
