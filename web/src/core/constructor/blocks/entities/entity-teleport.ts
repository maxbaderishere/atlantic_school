// "Entity teleport": entity.teleport(x, y, z), to the middle of the block.

import { defineBlock, plug, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_entity_teleport",
  category: "entities",
  order: 50,
  python: ["Entity.teleport"],
  definition: {
    message0: "%{BKY_MC_ENTITY_TELEPORT}",
    args0: [
      { type: "input_value", name: "ENTITY", check: "String" },
      { type: "input_value", name: "X", check: "Number" },
      { type: "input_value", name: "Y", check: "Number" },
      { type: "input_value", name: "Z", check: "Number" },
    ],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
  },
  generator: (block, g) => {
    const entity = g.value(block, "ENTITY", g.Order.MEMBER, "None");
    const x = g.value(block, "X");
    const y = g.value(block, "Y");
    const z = g.value(block, "Z");
    return `${entity}.teleport(${x}, ${y}, ${z})\n`;
  },
  toolbox: { inputs: { X: shadowNumber(0), Y: shadowNumber(65), Z: shadowNumber(0) } },
  messages: {
    ru: { MC_ENTITY_TELEPORT: "%1 телепортировать в x %2 y %3 z %4" },
    "pt-br": { MC_ENTITY_TELEPORT: "%1 teletransportar para x %2 y %3 z %4" },
  },
  docs: {
    ru: {
      description: "Мгновенно переносит существо в центр блока.",
      args: { ENTITY: "существо", X: "координата x", Y: "высота y", Z: "координата z" },
    },
    "pt-br": {
      description: "Leva a criatura de uma vez para o centro do bloco.",
      args: { ENTITY: "criatura", X: "coordenada x", Y: "altura y", Z: "coordenada z" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_entity_teleport",
          inputs: {
            ENTITY: plug({ type: "variables_get", fields: { VAR: { name: "мобик" } } }),
            X: shadowNumber(5),
            Y: shadowNumber(65),
            Z: shadowNumber(-3),
          },
        },
      ],
      python: "мобик.teleport(5, 65, -3)\nyield\n",
    },
  ],
});
