// "Spawn an entity": entity = mc.spawn_entity(x, y, z, type). The variable then holds the entity.

import { defineBlock, shadowNumber } from "../../define.ts";
import { shadowEntity } from "./entity.ts";

/** Variable the block creates, by language; the student may pick another variable. */
export const DEFAULT_VARIABLE = { ru: "существо", "pt-br": "criatura" };

export default defineBlock({
  type: "mc_spawn_entity",
  category: "entities",
  order: 10,
  python: ["spawn_entity"],
  definition: ({ locale }) => ({
    message0: "%{BKY_MC_SPAWN_ENTITY}",
    args0: [
      { type: "input_value", name: "ENTITY", check: "String" },
      { type: "input_value", name: "X", check: "Number" },
      { type: "input_value", name: "Y", check: "Number" },
      { type: "input_value", name: "Z", check: "Number" },
      { type: "field_variable", name: "VAR", variable: DEFAULT_VARIABLE[locale] },
    ],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
  }),
  generator: (block, g) => {
    const x = g.value(block, "X");
    const y = g.value(block, "Y");
    const z = g.value(block, "Z");
    const entity = g.value(block, "ENTITY", g.Order.NONE, '"pig"');
    return `${g.variable(block, "VAR")} = spawn_entity(${x}, ${y}, ${z}, ${entity})\n`;
  },
  toolbox: {
    inputs: { ENTITY: shadowEntity("pig"), X: shadowNumber(0), Y: shadowNumber(0), Z: shadowNumber(0) },
  },
  messages: {
    ru: { MC_SPAWN_ENTITY: "создать %1 в x %2 y %3 z %4 и запомнить в %5" },
    "pt-br": { MC_SPAWN_ENTITY: "criar %1 em x %2 y %3 z %4 e guardar em %5" },
  },
  docs: {
    ru: {
      description:
        "Создаёт существо в точке мира и запоминает его в переменной. " +
        "Потом с этой переменной можно управлять существом.",
      args: { ENTITY: "какое существо", X: "координата x", Y: "высота y", Z: "координата z" },
    },
    "pt-br": {
      description:
        "Cria uma criatura num ponto do mundo e guarda numa variável. " +
        "Depois use essa variável para controlar a criatura.",
      args: { ENTITY: "que criatura", X: "coordenada x", Y: "altura y", Z: "coordenada z" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_spawn_entity",
          inputs: {
            ENTITY: shadowEntity("pig"),
            X: shadowNumber(5),
            Y: shadowNumber(0),
            Z: shadowNumber(-3),
          },
        },
      ],
      python: 'существо = spawn_entity(5, 0, -3, "pig")\nyield\n',
    },
  ],
});
