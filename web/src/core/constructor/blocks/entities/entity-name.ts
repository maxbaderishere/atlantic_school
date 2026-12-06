// "Entity name": entity.set_name(name), a name always shown above the entity.

import { defineBlock, plug, shadowText } from "../../define.ts";

const MESSAGES = {
  ru: { MC_ENTITY_NAME: "%1 имя %2", MC_ENTITY_NAME_EXAMPLE: "Хрюша" },
  "pt-br": { MC_ENTITY_NAME: "%1 nome %2", MC_ENTITY_NAME_EXAMPLE: "Porquinho" },
};

export default defineBlock({
  type: "mc_entity_name",
  category: "entities",
  order: 100,
  python: ["Entity.set_name"],
  definition: {
    message0: "%{BKY_MC_ENTITY_NAME}",
    args0: [
      { type: "input_value", name: "ENTITY", check: "String" },
      { type: "input_value", name: "NAME" },
    ],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
  },
  generator: (block, g) => {
    const entity = g.value(block, "ENTITY", g.Order.MEMBER, "None");
    return `${entity}.set_name(${g.text(block, "NAME")})\n`;
  },
  toolbox: (locale) => ({ inputs: { NAME: shadowText(MESSAGES[locale].MC_ENTITY_NAME_EXAMPLE) } }),
  messages: MESSAGES,
  docs: {
    ru: {
      description: "Даёт существу имя, которое всегда видно над ним.",
      args: { ENTITY: "существо", NAME: "имя" },
    },
    "pt-br": {
      description: "Dá um nome à criatura, que fica sempre visível acima dela.",
      args: { ENTITY: "criatura", NAME: "nome" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_entity_name",
          inputs: {
            ENTITY: plug({ type: "variables_get", fields: { VAR: { name: "мобик" } } }),
            NAME: shadowText("Bob"),
          },
        },
      ],
      python: 'мобик.set_name("Bob")\nyield\n',
    },
  ],
});
