// "Fill an area": mc.fill(x1, y1, z1, x2, y2, z2, block).

import { defineBlock, shadowMaterial, shadowNumber } from "../../define.ts";

const CORNERS = ["X1", "Y1", "Z1", "X2", "Y2", "Z2"];

export default defineBlock({
  type: "mc_fill",
  category: "world",
  order: 20,
  python: ["fill"],
  // Three rows: the block type, the first corner, the second one. The row breaks (%2, %4) are
  // added here, so the texts in `messages` stay free of them.
  definition: {
    message0: "%{BKY_MC_FILL} %2",
    args0: [{ type: "input_value", name: "BLOCK", check: "String" }, { type: "input_end_row" }],
    message1: "%{BKY_MC_FILL_FROM} %4",
    args1: [
      ...CORNERS.slice(0, 3).map((name) => ({ type: "input_value", name, check: "Number" })),
      { type: "input_end_row" },
    ],
    message2: "%{BKY_MC_FILL_TO}",
    args2: CORNERS.slice(3).map((name) => ({ type: "input_value", name, check: "Number" })),
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
  },
  generator: (block, g) => {
    const corners = CORNERS.map((name) => g.value(block, name)).join(", ");
    return `fill(${corners}, ${g.text(block, "BLOCK")})\n`;
  },
  toolbox: {
    inputs: {
      BLOCK: shadowMaterial("glass"),
      X1: shadowNumber(0),
      Y1: shadowNumber(64),
      Z1: shadowNumber(0),
      X2: shadowNumber(4),
      Y2: shadowNumber(66),
      Z2: shadowNumber(4),
    },
  },
  messages: {
    ru: {
      MC_FILL: "заполнить блоком %1",
      MC_FILL_FROM: "от x %1 y %2 z %3",
      MC_FILL_TO: "до x %1 y %2 z %3",
    },
    "pt-br": {
      MC_FILL: "preencher com %1",
      MC_FILL_FROM: "de x %1 y %2 z %3",
      MC_FILL_TO: "até x %1 y %2 z %3",
    },
  },
  docs: {
    ru: {
      description: "Заполняет блоками коробку между двумя углами. Оба угла входят в коробку.",
      args: {
        BLOCK: "каким блоком заполнить",
        X1: "x первого угла",
        Y1: "высота y первого угла",
        Z1: "z первого угла",
        X2: "x второго угла",
        Y2: "высота y второго угла",
        Z2: "z второго угла",
      },
    },
    "pt-br": {
      description: "Preenche com blocos a caixa entre dois cantos. Os dois cantos fazem parte da caixa.",
      args: {
        BLOCK: "com qual bloco preencher",
        X1: "x do primeiro canto",
        Y1: "altura y do primeiro canto",
        Z1: "z do primeiro canto",
        X2: "x do segundo canto",
        Y2: "altura y do segundo canto",
        Z2: "z do segundo canto",
      },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_fill",
          inputs: {
            BLOCK: shadowMaterial("stone"),
            X1: shadowNumber(0),
            Y1: shadowNumber(64),
            Z1: shadowNumber(0),
            X2: shadowNumber(5),
            Y2: shadowNumber(64),
            Z2: shadowNumber(5),
          },
        },
      ],
      python: 'fill(0, 64, 0, 5, 64, 5, "stone")\nyield\n',
    },
  ],
});
