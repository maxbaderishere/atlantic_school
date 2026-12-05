// "Particles": mc.spawn_particle(x, y, z, particle, count), seen by everyone nearby.

import { defineBlock, shadowNumber } from "../../define.ts";
import { shadowParticle } from "./particle.ts";

export default defineBlock({
  type: "mc_spawn_particle",
  category: "world",
  order: 80,
  python: ["spawn_particle"],
  definition: {
    message0: "%{BKY_MC_SPAWN_PARTICLE}",
    args0: [
      { type: "input_value", name: "PARTICLE", check: "String" },
      { type: "input_value", name: "COUNT", check: "Number" },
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
    const particle = g.value(block, "PARTICLE", g.Order.NONE, '"heart"');
    const count = g.value(block, "COUNT", g.Order.NONE, "1");
    return `spawn_particle(${x}, ${y}, ${z}, ${particle}, ${count})\n`;
  },
  toolbox: {
    inputs: {
      PARTICLE: shadowParticle("heart"),
      COUNT: shadowNumber(10),
      X: shadowNumber(0),
      Y: shadowNumber(70),
      Z: shadowNumber(0),
    },
  },
  messages: {
    ru: { MC_SPAWN_PARTICLE: "частицы %1 ×%2 в x %3 y %4 z %5" },
    "pt-br": { MC_SPAWN_PARTICLE: "partículas %1 ×%2 em x %3 y %4 z %5" },
  },
  docs: {
    ru: {
      description: "Показывает частицы в точке мира, их видят все рядом. Не больше 100 за раз.",
      args: {
        PARTICLE: "какие частицы",
        COUNT: "сколько",
        X: "координата x",
        Y: "высота y",
        Z: "координата z",
      },
    },
    "pt-br": {
      description: "Mostra partículas num ponto do mundo; todos por perto veem. Até 100 de uma vez.",
      args: {
        PARTICLE: "que partículas",
        COUNT: "quantas",
        X: "coordenada x",
        Y: "altura y",
        Z: "coordenada z",
      },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_spawn_particle",
          inputs: {
            PARTICLE: shadowParticle("heart"),
            COUNT: shadowNumber(20),
            X: shadowNumber(1),
            Y: shadowNumber(65),
            Z: shadowNumber(-3),
          },
        },
      ],
      python: 'spawn_particle(1, 65, -3, "heart", 20)\nyield\n',
    },
  ],
});
