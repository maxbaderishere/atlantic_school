// "Teleport me": mc.teleport(x, y, z) moves the student's own player.

import { defineBlock, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_teleport",
  category: "player",
  order: 10,
  python: ["teleport"],
  definition: {
    message0: "%{BKY_MC_TELEPORT}",
    args0: [
      { type: "input_value", name: "X", check: "Number" },
      { type: "input_value", name: "Y", check: "Number" },
      { type: "input_value", name: "Z", check: "Number" },
    ],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
  },
  generator: (block, g) => {
    const x = g.value(block, "X");
    const y = g.value(block, "Y");
    const z = g.value(block, "Z");
    return `teleport(${x}, ${y}, ${z})\n`;
  },
  toolbox: { inputs: { X: shadowNumber(0), Y: shadowNumber(70), Z: shadowNumber(0) } },
  messages: {
    ru: { MC_TELEPORT: "телепортироваться в x %1 y %2 z %3" },
    "pt-br": { MC_TELEPORT: "teletransportar para x %1 y %2 z %3" },
  },
  docs: {
    ru: {
      description: "Переносит твоего игрока в точку мира.",
      args: { X: "координата x", Y: "высота y", Z: "координата z" },
    },
    "pt-br": {
      description: "Leva o seu jogador para um ponto do mundo.",
      args: { X: "coordenada x", Y: "altura y", Z: "coordenada z" },
    },
  },
  examples: [
    {
      blocks: [
        { type: "mc_teleport", inputs: { X: shadowNumber(5), Y: shadowNumber(80), Z: shadowNumber(-5) } },
      ],
      python: "teleport(5, 80, -5)\nyield\n",
    },
  ],
});
