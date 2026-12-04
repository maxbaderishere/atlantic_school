// "When run": the hat block a script starts at. Only blocks stacked under it become code.

import { defineBlock, shadowText } from "../../define.js";

export default defineBlock({
  type: "mc_when_run",
  category: "events",
  order: 10,
  entry: true,
  definition: {
    message0: "%{BKY_MC_WHEN_RUN}",
    nextStatement: null,
    style: { hat: "cap" },
  },
  // The code is that of the blocks below it: the generator adds them itself
  generator: () => "",
  messages: {
    ru: { MC_WHEN_RUN: "когда нажали «Запустить»" },
    "pt-br": { MC_WHEN_RUN: "quando clicar em «Executar»" },
  },
  docs: {
    ru: { description: "Программа начинается здесь. Работают только блоки, прицепленные снизу." },
    "pt-br": { description: "O programa começa aqui. Só funcionam os blocos encaixados embaixo." },
  },
  examples: [
    {
      // A block lying apart is not part of the program
      workspace: {
        blocks: {
          blocks: [
            {
              type: "mc_when_run",
              x: 0,
              y: 0,
              next: { block: { type: "mc_message", inputs: { TEXT: shadowText("in") } } },
            },
            { type: "mc_message", x: 0, y: 300, inputs: { TEXT: shadowText("out") } },
          ],
        },
      },
      python: 'message("in")\n',
    },
  ],
});
