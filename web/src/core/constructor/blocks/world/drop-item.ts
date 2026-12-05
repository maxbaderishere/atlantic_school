// "Drop items": mc.drop_item(x, y, z, item, count), lying in the middle of the block.

import { defineBlock, shadowNumber } from "../../define.ts";
import { shadowItem } from "./item.ts";

export default defineBlock({
  type: "mc_drop_item",
  category: "world",
  order: 35,
  python: ["drop_item"],
  definition: {
    message0: "%{BKY_MC_DROP_ITEM}",
    args0: [
      { type: "input_value", name: "COUNT", check: "Number" },
      { type: "input_value", name: "ITEM", check: "String" },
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
    const item = g.value(block, "ITEM", g.Order.NONE, '"apple"');
    const count = g.value(block, "COUNT", g.Order.NONE, "1");
    return `drop_item(${x}, ${y}, ${z}, ${item}, ${count})\n`;
  },
  toolbox: {
    inputs: {
      COUNT: shadowNumber(1),
      ITEM: shadowItem("apple"),
      X: shadowNumber(0),
      Y: shadowNumber(70),
      Z: shadowNumber(0),
    },
  },
  messages: {
    ru: { MC_DROP_ITEM: "выбросить %1 шт. %2 в x %3 y %4 z %5" },
    "pt-br": { MC_DROP_ITEM: "jogar %1 de %2 em x %3 y %4 z %5" },
  },
  docs: {
    ru: {
      description:
        "Выбрасывает предметы в точку мира: они лежат посередине блока, подобрать может любой. " +
        "Не больше 64 за раз. Командные блоки, порталы и яйца призыва нельзя.",
      args: {
        COUNT: "сколько штук",
        ITEM: "какой предмет",
        X: "координата x",
        Y: "высота y",
        Z: "координата z",
      },
    },
    "pt-br": {
      description:
        "Joga itens num ponto do mundo: ficam no meio do bloco e qualquer um pode pegar. " +
        "Até 64 de uma vez. Blocos de comando, portais e ovos de geração não.",
      args: { COUNT: "quantos", ITEM: "que item", X: "coordenada x", Y: "altura y", Z: "coordenada z" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_drop_item",
          inputs: {
            COUNT: shadowNumber(3),
            ITEM: shadowItem("cookie"),
            X: shadowNumber(1),
            Y: shadowNumber(64),
            Z: shadowNumber(-2),
          },
        },
      ],
      python: 'drop_item(1, 64, -2, "cookie", 3)\nyield\n',
    },
  ],
});
