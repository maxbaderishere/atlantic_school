// "Wait N seconds": mc.wait(seconds). Stop ends the pause at once.

import { defineBlock, shadowNumber } from "../../define.js";

export default defineBlock({
  type: "mc_wait",
  category: "world",
  order: 70,
  python: ["wait"],
  definition: {
    message0: "%{BKY_MC_WAIT}",
    args0: [{ type: "input_value", name: "SECONDS", check: "Number" }],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
  },
  generator: (block, g) => `wait(${g.value(block, "SECONDS")})\n`,
  toolbox: { inputs: { SECONDS: shadowNumber(1) } },
  messages: {
    ru: { MC_WAIT: "ждать %1 сек." },
    "pt-br": { MC_WAIT: "esperar %1 seg." },
  },
  docs: {
    ru: { description: "Ставит программу на паузу. Можно дробное число: 0.5 — полсекунды.", args: { SECONDS: "сколько секунд" } },
    "pt-br": { description: "Pausa o programa. Pode ser fracionado: 0.5 é meio segundo.", args: { SECONDS: "quantos segundos" } },
  },
  examples: [
    { blocks: [{ type: "mc_wait", inputs: { SECONDS: shadowNumber(0.5) } }], python: "wait(0.5)\n" },
  ],
});
