// "Entity walk to and wait": the script waits until the entity arrives (atlantic_school._scripts.walk_to), the other scripts go on.

import { defineBlock, plug, shadowNumber } from "../../define.ts";

export default defineBlock({
  type: "mc_entity_walk_to",
  category: "entities",
  order: 40,
  python: ["Entity.move_to"],
  definition: {
    message0: "%{BKY_MC_ENTITY_WALK_TO}",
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
    return `yield from walk_to(${entity}, ${x}, ${y}, ${z})\n`;
  },
  toolbox: { inputs: { X: shadowNumber(0), Y: shadowNumber(65), Z: shadowNumber(0) } },
  messages: {
    ru: { MC_ENTITY_WALK_TO: "%1 иди к x %2 y %3 z %4 и жди" },
    "pt-br": { MC_ENTITY_WALK_TO: "%1 ir para x %2 y %3 z %4 e esperar" },
  },
  docs: {
    ru: {
      description:
        "Существо идёт к блоку и ждёт, пока дойдёт; другие скрипты в это время работают. Если пути нет или существо застряло, будет ошибка.",
      args: { ENTITY: "существо", X: "координата x", Y: "высота y", Z: "координата z" },
    },
    "pt-br": {
      description:
        "A criatura anda até o bloco e espera chegar; os outros scripts continuam enquanto isso. Se não houver caminho ou ela ficar presa, dá erro.",
      args: { ENTITY: "criatura", X: "coordenada x", Y: "altura y", Z: "coordenada z" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_entity_walk_to",
          inputs: {
            ENTITY: plug({ type: "variables_get", fields: { VAR: { name: "мобик" } } }),
            X: shadowNumber(5),
            Y: shadowNumber(65),
            Z: shadowNumber(-3),
          },
        },
      ],
      python: "yield from walk_to(мобик, 5, 65, -3)\nyield\n",
    },
  ],
});
