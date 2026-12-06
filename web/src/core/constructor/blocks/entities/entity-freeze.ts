// "Entity freeze": entity.freeze(True|False); the on/off choice is a dropdown of the block itself.

import { defineBlock, plug } from "../../define.ts";

/** Value -> what the student reads. */
const STATES = {
  TRUE: { ru: "вкл", "pt-br": "ligado" },
  FALSE: { ru: "выкл", "pt-br": "desligado" },
};

export default defineBlock({
  type: "mc_entity_freeze",
  category: "entities",
  order: 90,
  python: ["Entity.freeze"],
  definition: ({ locale }) => ({
    message0: "%{BKY_MC_ENTITY_FREEZE}",
    args0: [
      { type: "input_value", name: "ENTITY", check: "String" },
      {
        type: "field_dropdown",
        name: "ON",
        options: Object.entries(STATES).map(([value, name]) => [name[locale], value]),
      },
    ],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
  }),
  generator: (block, g) => {
    const entity = g.value(block, "ENTITY", g.Order.MEMBER, "None");
    return `${entity}.freeze(${block.getFieldValue("ON") === "TRUE" ? "True" : "False"})\n`;
  },
  toolbox: { fields: { ON: "TRUE" } },
  messages: {
    ru: { MC_ENTITY_FREEZE: "%1 замереть %2" },
    "pt-br": { MC_ENTITY_FREEZE: "%1 congelar %2" },
  },
  docs: {
    ru: {
      description: "Замораживает существо на месте или снова отпускает его.",
      args: { ENTITY: "существо", ON: "включить или выключить" },
    },
    "pt-br": {
      description: "Deixa a criatura parada no lugar ou solta de novo.",
      args: { ENTITY: "criatura", ON: "ligar ou desligar" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_entity_freeze",
          fields: { ON: "TRUE" },
          inputs: { ENTITY: plug({ type: "variables_get", fields: { VAR: { name: "мобик" } } }) },
        },
      ],
      python: "мобик.freeze(True)\nyield\n",
    },
    {
      blocks: [
        {
          type: "mc_entity_freeze",
          fields: { ON: "FALSE" },
          inputs: { ENTITY: plug({ type: "variables_get", fields: { VAR: { name: "мобик" } } }) },
        },
      ],
      python: "мобик.freeze(False)\nyield\n",
    },
  ],
});
