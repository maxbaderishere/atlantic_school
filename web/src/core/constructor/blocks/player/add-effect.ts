// "Effect": mc.effect(effect, seconds, level), a potion effect on the student's own player.

import { defineBlock, shadowNumber } from "../../define.ts";
import { shadowEffect } from "./effect.ts";

export default defineBlock({
  type: "mc_add_effect",
  category: "player",
  order: 130,
  python: ["effect"],
  definition: {
    message0: "%{BKY_MC_ADD_EFFECT}",
    args0: [
      { type: "input_value", name: "EFFECT", check: "String" },
      { type: "input_value", name: "SECONDS", check: "Number" },
      { type: "input_value", name: "LEVEL", check: "Number" },
    ],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
  },
  generator: (block, g) => {
    const effect = g.value(block, "EFFECT", g.Order.NONE, '"speed"');
    const seconds = g.value(block, "SECONDS", g.Order.NONE, "10");
    const level = g.value(block, "LEVEL", g.Order.NONE, "1");
    return `effect(${effect}, ${seconds}, ${level})\n`;
  },
  toolbox: { inputs: { EFFECT: shadowEffect("speed"), SECONDS: shadowNumber(10), LEVEL: shadowNumber(1) } },
  messages: {
    ru: { MC_ADD_EFFECT: "эффект %1 на %2 сек. уровень %3" },
    "pt-br": { MC_ADD_EFFECT: "efeito %1 por %2 s nível %3" },
  },
  docs: {
    ru: {
      description:
        "Накладывает на тебя эффект зелья: до 300 секунд, уровень от 1 до 5. " +
        "Знамения, которые запускают рейды, нельзя.",
      args: { EFFECT: "какой эффект", SECONDS: "сколько секунд", LEVEL: "уровень" },
    },
    "pt-br": {
      description:
        "Põe em você um efeito de poção: até 300 segundos, nível de 1 a 5. " +
        "Os presságios, que começam invasões, não.",
      args: { EFFECT: "que efeito", SECONDS: "quantos segundos", LEVEL: "nível" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_add_effect",
          inputs: { EFFECT: shadowEffect("jump_boost"), SECONDS: shadowNumber(30), LEVEL: shadowNumber(3) },
        },
      ],
      python: 'effect("jump_boost", 30, 3)\nyield\n',
    },
  ],
});
