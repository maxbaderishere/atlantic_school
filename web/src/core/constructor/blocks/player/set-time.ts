// "My time of day": mc.set_time(time), seen only by the student; the others keep the world's time.

import { defineBlock, shadowNumber } from "../../define.ts";
import { shadowTimeOfDay } from "./time-of-day.ts";

export default defineBlock({
  type: "mc_set_time",
  category: "player",
  order: 30,
  python: ["set_time"],
  definition: {
    message0: "%{BKY_MC_SET_TIME}",
    args0: [{ type: "input_value", name: "TIME", check: ["String", "Number"] }],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
  },
  generator: (block, g) => `set_time(${g.value(block, "TIME", g.Order.NONE, '"day"')})\n`,
  // From the list, or ticks for any moment of the day
  toolbox: [{ inputs: { TIME: shadowTimeOfDay("night") } }, { inputs: { TIME: shadowNumber(6000) } }],
  messages: {
    ru: { MC_SET_TIME: "установить время суток %1" },
    "pt-br": { MC_SET_TIME: "minha hora do dia %1" },
  },
  docs: {
    ru: {
      description:
        "Меняет время суток только для тебя, у других игроков оно прежнее. Небо замирает, " +
        "пока не возьмёшь «обычное время». Можно число от 0 до 23999: 6000 — полдень, 18000 — полночь.",
      args: { TIME: "какое время" },
    },
    "pt-br": {
      description:
        "Muda a hora do dia só para você; para os outros jogadores ela continua igual. O céu fica " +
        "parado até usar «hora normal». Pode ser um número de 0 a 23999: 6000 é meio-dia, 18000 é meia-noite.",
      args: { TIME: "que hora" },
    },
  },
  examples: [
    {
      blocks: [{ type: "mc_set_time", inputs: { TIME: shadowTimeOfDay("night") } }],
      python: 'set_time("night")\nyield\n',
    },
    {
      blocks: [{ type: "mc_set_time", inputs: { TIME: shadowNumber(6000) } }],
      python: "set_time(6000)\nyield\n",
    },
  ],
});
