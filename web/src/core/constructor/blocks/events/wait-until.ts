// "Wait until": pauses its own script until the condition is true, like Scratch's "wait until";
// the other scripts go on meanwhile. An empty condition waits until Stop.

import { defineBlock, plug, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_wait_until",
  category: "events",
  order: 30,
  definition: {
    message0: "%{BKY_MC_WAIT_UNTIL}",
    args0: [{ type: "input_value", name: "CONDITION", check: "Boolean" }],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
  },
  generator: (block, g) => g.waitUntil(g.value(block, "CONDITION", g.Order.LOGICAL_NOT, "False")),
  messages: {
    ru: { MC_WAIT_UNTIL: "ждать, пока %1" },
    "pt-br": { MC_WAIT_UNTIL: "esperar até %1" },
  },
  docs: {
    ru: {
      description:
        "Ставит свой скрипт на паузу, пока условие не станет верным. Другие скрипты в это время " +
        "работают. Если условие уже верно, сразу идёт дальше.",
      args: { CONDITION: "чего ждать" },
    },
    "pt-br": {
      description:
        "Pausa o seu script até a condição ficar verdadeira. Os outros scripts continuam enquanto isso. " +
        "Se a condição já é verdadeira, segue em frente na hora.",
      args: { CONDITION: "o que esperar" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_wait_until",
          inputs: {
            CONDITION: plug({
              type: "logic_compare",
              fields: { OP: "EQ" },
              inputs: {
                A: plug({
                  type: "mc_get_block",
                  inputs: { X: shadowNumber(0), Y: shadowNumber(64), Z: shadowNumber(0) },
                }),
                B: { shadow: { type: "mc_material", fields: { MATERIAL: "air" } } },
              },
            }),
          },
        },
      ],
      python: 'while not get_block(0, 64, 0) == "air":\n    yield from pause(0.05)\n',
    },
    {
      blocks: [{ type: "mc_wait_until" }],
      python: "while not False:\n    yield from pause(0.05)\n",
    },
  ],
});
