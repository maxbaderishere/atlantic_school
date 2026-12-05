// "Block at x y z": mc.get_block(x, y, z), the short id of the block there.

import { defineBlock, plug, shadowMaterial, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_get_block",
  category: "world",
  order: 30,
  python: ["get_block"],
  definition: {
    message0: "%{BKY_MC_GET_BLOCK}",
    args0: [
      { type: "input_value", name: "X", check: "Number" },
      { type: "input_value", name: "Y", check: "Number" },
      { type: "input_value", name: "Z", check: "Number" },
    ],
    inputsInline: true,
    output: "String",
  },
  generator: (block, g) => {
    const x = g.value(block, "X");
    const y = g.value(block, "Y");
    const z = g.value(block, "Z");
    return [`get_block(${x}, ${y}, ${z})`, g.Order.FUNCTION_CALL];
  },
  toolbox: { inputs: { X: shadowNumber(0), Y: shadowNumber(63), Z: shadowNumber(0) } },
  messages: {
    ru: { MC_GET_BLOCK: "блок в x %1 y %2 z %3" },
    "pt-br": { MC_GET_BLOCK: "bloco em x %1 y %2 z %3" },
  },
  docs: {
    ru: {
      description: "Какой блок стоит в этой точке. Его можно сравнить с блоком из списка.",
      args: { X: "координата x", Y: "высота y", Z: "координата z" },
    },
    "pt-br": {
      description: "Qual bloco está neste ponto. Dá para comparar com um bloco da lista.",
      args: { X: "coordenada x", Y: "altura y", Z: "coordenada z" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "controls_if",
          inputs: {
            IF0: plug({
              type: "logic_compare",
              fields: { OP: "EQ" },
              inputs: {
                A: plug({
                  type: "mc_get_block",
                  inputs: { X: shadowNumber(0), Y: shadowNumber(63), Z: shadowNumber(0) },
                }),
                B: shadowMaterial("grass_block"),
              },
            }),
            DO0: plug({
              type: "mc_place",
              inputs: {
                BLOCK: shadowMaterial("stone"),
                X: shadowNumber(0),
                Y: shadowNumber(63),
                Z: shadowNumber(0),
              },
            }),
          },
        },
      ],
      python: 'if get_block(0, 63, 0) == "grass_block":\n    place(0, 63, 0, "stone")\n    yield\n',
    },
  ],
});
