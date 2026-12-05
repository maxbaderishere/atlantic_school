// "Place a block": mc.place(x, y, z, block).

import { defineBlock, plug, shadowMaterial, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_place",
  category: "world",
  order: 10,
  python: ["place"],
  definition: {
    message0: "%{BKY_MC_PLACE}",
    args0: [
      { type: "input_value", name: "BLOCK", check: "String" },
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
    return `place(${x}, ${y}, ${z}, ${g.text(block, "BLOCK")})\n`;
  },
  toolbox: {
    inputs: { BLOCK: shadowMaterial("stone"), X: shadowNumber(0), Y: shadowNumber(64), Z: shadowNumber(0) },
  },
  messages: {
    ru: { MC_PLACE: "поставить %1 в x %2 y %3 z %4" },
    "pt-br": { MC_PLACE: "colocar %1 em x %2 y %3 z %4" },
  },
  docs: {
    ru: {
      description: "Ставит блок в точку мира. Дробные координаты округляются вниз.",
      args: { BLOCK: "какой блок поставить", X: "координата x", Y: "высота y", Z: "координата z" },
    },
    "pt-br": {
      description: "Coloca um bloco num ponto do mundo. Coordenadas com vírgula são arredondadas para baixo.",
      args: { BLOCK: "qual bloco colocar", X: "coordenada x", Y: "altura y", Z: "coordenada z" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_place",
          inputs: {
            BLOCK: shadowMaterial("oak_planks"),
            X: shadowNumber(10),
            Y: shadowNumber(64),
            Z: shadowNumber(-3),
          },
        },
      ],
      python: 'place(10, 64, -3, "oak_planks")\nyield\n',
    },
    {
      // Division gives a fraction: place() rounds it down itself
      blocks: [
        {
          type: "mc_place",
          inputs: {
            BLOCK: shadowMaterial("glass"),
            X: plug({
              type: "math_arithmetic",
              fields: { OP: "DIVIDE" },
              inputs: { A: shadowNumber(7), B: shadowNumber(2) },
            }),
            Y: shadowNumber(64),
            Z: shadowNumber(0),
          },
        },
      ],
      python: 'place(7 / 2, 64, 0, "glass")\nyield\n',
    },
  ],
});
