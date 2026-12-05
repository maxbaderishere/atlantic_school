// "Write in chat": mc.message(text), seen only by the student's own player.

import { defineBlock, plug, shadowNumber, shadowText } from "../../define.ts";
import type { Locale } from "../../../shared/locale.ts";

const MESSAGES: Record<Locale, { MC_MESSAGE: string; MC_MESSAGE_EXAMPLE: string }> = {
  ru: { MC_MESSAGE: "написать в чат %1", MC_MESSAGE_EXAMPLE: "Привет!" },
  "pt-br": { MC_MESSAGE: "escrever no chat %1", MC_MESSAGE_EXAMPLE: "Olá!" },
};

export default defineBlock({
  type: "mc_message",
  category: "other",
  order: 10,
  python: ["message"],
  definition: {
    message0: "%{BKY_MC_MESSAGE}",
    args0: [{ type: "input_value", name: "TEXT" }],
    previousStatement: null,
    nextStatement: null,
  },
  generator: (block, g) => `message(${g.text(block, "TEXT")})\n`,
  toolbox: (locale) => ({ inputs: { TEXT: shadowText(MESSAGES[locale].MC_MESSAGE_EXAMPLE) } }),
  messages: MESSAGES,
  docs: {
    ru: {
      description: "Пишет сообщение в чат. Его видишь только ты. Можно написать и число.",
      args: { TEXT: "текст или число" },
    },
    "pt-br": {
      description: "Escreve uma mensagem no chat. Só você vê. Também dá para escrever um número.",
      args: { TEXT: "texto ou número" },
    },
  },
  examples: [
    {
      blocks: [{ type: "mc_message", inputs: { TEXT: shadowText('Say "hi"') } }],
      python: "message('Say \"hi\"')\nyield\n",
    },
    {
      blocks: [
        {
          type: "mc_message",
          inputs: {
            TEXT: plug({
              type: "math_arithmetic",
              fields: { OP: "ADD" },
              inputs: { A: shadowNumber(2), B: shadowNumber(3) },
            }),
          },
        },
      ],
      python: "message(2 + 3)\nyield\n",
    },
  ],
});
