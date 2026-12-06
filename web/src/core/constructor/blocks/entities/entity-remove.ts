// "Entity remove": entity.remove(), the entity disappears.

import { defineBlock, plug } from "../../define.ts";

export default defineBlock({
  type: "mc_entity_remove",
  category: "entities",
  order: 60,
  python: ["Entity.remove"],
  definition: {
    message0: "%{BKY_MC_ENTITY_REMOVE}",
    args0: [{ type: "input_value", name: "ENTITY", check: "String" }],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
  },
  generator: (block, g) => {
    const entity = g.value(block, "ENTITY", g.Order.MEMBER, "None");
    return `${entity}.remove()\n`;
  },
  messages: {
    ru: { MC_ENTITY_REMOVE: "%1 убрать" },
    "pt-br": { MC_ENTITY_REMOVE: "%1 remover" },
  },
  docs: {
    ru: {
      description: "Убирает твоё существо из мира.",
      args: { ENTITY: "существо" },
    },
    "pt-br": {
      description: "Tira a sua criatura do mundo.",
      args: { ENTITY: "criatura" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_entity_remove",
          inputs: { ENTITY: plug({ type: "variables_get", fields: { VAR: { name: "мобик" } } }) },
        },
      ],
      python: "мобик.remove()\nyield\n",
    },
  ],
});
