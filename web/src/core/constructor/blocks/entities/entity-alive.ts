// "Entity alive?": entity.is_alive(), true while the entity is still in the world.

import { defineBlock, plug, shadowText } from "../../define.ts";

export default defineBlock({
  type: "mc_entity_alive",
  category: "entities",
  order: 70,
  python: ["Entity.is_alive"],
  definition: {
    message0: "%{BKY_MC_ENTITY_ALIVE}",
    args0: [{ type: "input_value", name: "ENTITY", check: "String" }],
    inputsInline: true,
    output: "Boolean",
  },
  generator: (block, g) => {
    const entity = g.value(block, "ENTITY", g.Order.MEMBER, "None");
    return [`${entity}.is_alive()`, g.Order.FUNCTION_CALL];
  },
  messages: {
    ru: { MC_ENTITY_ALIVE: "%1 жив?" },
    "pt-br": { MC_ENTITY_ALIVE: "%1 está vivo?" },
  },
  docs: {
    ru: {
      description: "Верно, пока существо в мире. Если его убили или убрали, будет неверно.",
      args: { ENTITY: "существо" },
    },
    "pt-br": {
      description: "Verdadeiro enquanto a criatura estiver no mundo. Se ela morreu ou foi removida, é falso.",
      args: { ENTITY: "criatura" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "controls_if",
          inputs: {
            IF0: plug({
              type: "mc_entity_alive",
              inputs: { ENTITY: plug({ type: "variables_get", fields: { VAR: { name: "мобик" } } }) },
            }),
            DO0: plug({ type: "mc_message", inputs: { TEXT: shadowText("a") } }),
          },
        },
      ],
      python: 'if мобик.is_alive():\n    message("a")\n    yield\n',
    },
  ],
});
