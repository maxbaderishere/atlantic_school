// "Wait N seconds": pauses its own script while the other scripts go on (atlantic_school._scripts.pause).
// Stop ends the pause at once.

import { defineBlock, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_wait",
  category: "events",
  order: 20,
  definition: {
    message0: "%{BKY_MC_WAIT}",
    args0: [{ type: "input_value", name: "SECONDS", check: "Number" }],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
  },
  generator: (block, g) => g.pause(g.value(block, "SECONDS")),
  toolbox: { inputs: { SECONDS: shadowNumber(1) } },
  messages: {
    ru: { MC_WAIT: "ждать %1 сек." },
    "pt-br": { MC_WAIT: "esperar %1 seg." },
  },
  docs: {
    ru: {
      description:
        "Ставит на паузу свой скрипт, другие скрипты в это время работают. Можно дробное число: 0.5 — полсекунды.",
      args: { SECONDS: "сколько секунд" },
    },
    "pt-br": {
      description:
        "Pausa o seu script; os outros scripts continuam enquanto isso. Pode ser fracionado: 0.5 é meio segundo.",
      args: { SECONDS: "quantos segundos" },
    },
  },
  examples: [
    {
      blocks: [{ type: "mc_wait", inputs: { SECONDS: shadowNumber(0.5) } }],
      python: "yield from pause(0.5)\n",
    },
  ],
});
