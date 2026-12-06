// "Normal time": mc.reset_time(), the world's time again after "my time of day".

import { defineBlock } from "../../define.ts";

export default defineBlock({
  type: "mc_reset_time",
  category: "player",
  order: 40,
  python: ["reset_time"],
  definition: {
    message0: "%{BKY_MC_RESET_TIME}",
    previousStatement: null,
    nextStatement: null,
  },
  generator: () => "reset_time()\n",
  messages: {
    ru: { MC_RESET_TIME: "обычное время" },
    "pt-br": { MC_RESET_TIME: "hora normal" },
  },
  docs: {
    ru: { description: "Возвращает тебе время мира после блока «установить время суток»." },
    "pt-br": { description: "Volta a hora do mundo para você depois do bloco «minha hora do dia»." },
  },
  examples: [{ blocks: [{ type: "mc_reset_time" }], python: "reset_time()\nyield\n" }],
});
