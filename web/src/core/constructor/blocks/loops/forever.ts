// "Forever": while True. Nothing can follow it, like Scratch's "forever". The body goes through
// g.loopBody like every loop.

import { defineBlock, plug, shadowText } from "../../define.ts";

export default defineBlock({
  type: "mc_forever",
  category: "loops",
  order: 20,
  definition: {
    message0: "%{BKY_MC_FOREVER}",
    message1: "%1",
    args1: [{ type: "input_statement", name: "DO" }],
    previousStatement: null,
  },
  generator: (block, g) => `while True:
${g.loopBody(block, "DO")}`,
  messages: {
    ru: { MC_FOREVER: "всегда" },
    "pt-br": { MC_FOREVER: "sempre" },
  },
  docs: {
    ru: {
      description:
        "Повторяет блоки внутри снова и снова, пока не нажмёшь «Стоп». После этого блока ничего не выполнится.",
    },
    "pt-br": {
      description:
        "Repete os blocos de dentro sem parar, até você apertar «Parar». Depois deste bloco nada é executado.",
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_forever",
          inputs: { DO: plug({ type: "mc_message", inputs: { TEXT: shadowText("hi") } }) },
        },
      ],
      python: 'while True:\n    yield\n    message("hi")\n    yield\n',
    },
  ],
});
