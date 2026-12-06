// "Normal weather": mc.reset_weather(), the world's weather again after "my weather".

import { defineBlock } from "../../define.ts";

export default defineBlock({
  type: "mc_reset_weather",
  category: "player",
  order: 60,
  python: ["reset_weather"],
  definition: {
    message0: "%{BKY_MC_RESET_WEATHER}",
    previousStatement: null,
    nextStatement: null,
  },
  generator: () => "reset_weather()\n",
  messages: {
    ru: { MC_RESET_WEATHER: "обычная погода" },
    "pt-br": { MC_RESET_WEATHER: "tempo normal" },
  },
  docs: {
    ru: { description: "Возвращает тебе погоду мира после блока «установить погоду»." },
    "pt-br": { description: "Volta o tempo do mundo para você depois do bloco «meu tempo»." },
  },
  examples: [{ blocks: [{ type: "mc_reset_weather" }], python: "reset_weather()\nyield\n" }],
});
