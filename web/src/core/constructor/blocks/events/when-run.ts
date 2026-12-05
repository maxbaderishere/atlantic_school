// "When run": the hat block a script starts at. Only blocks stacked under it become code; the
// scripts of several "when run" blocks run side by side (program.js).

import { defineBlock, shadowText } from "../../define.ts";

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
    ru: {
      description:
        "Скрипт начинается здесь. Работают только блоки, прицепленные снизу. " +
        "Если таких блоков несколько, их скрипты работают одновременно.",
    },
    "pt-br": {
      description:
        "O script começa aqui. Só funcionam os blocos encaixados embaixo. " +
        "Com vários desses blocos, os scripts deles rodam ao mesmo tempo.",
    },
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
      python: 'message("in")\nyield\n',
    },
  ],
});
