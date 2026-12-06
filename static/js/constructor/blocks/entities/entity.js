// "Entity": an entity type picked from the list in shared/entities.js, as its short id.

import { defineBlock, shadowNumber } from "../../define.js";
import { ENTITIES } from "../../../shared/entities.js";

/**
 * Entity types the student can change in place.
 * @param {string} id Short id from shared/entities.js.
 * @returns {object}
 */
export function shadowEntity(id) {
  return { shadow: { type: "mc_entity", fields: { ENTITY: id } } };
}

export default defineBlock({
  type: "mc_entity",
  category: "entities",
  order: 20,
  definition: ({ locale }) => ({
    message0: "%1",
    args0: [{
      type: "field_dropdown",
      name: "ENTITY",
      options: ENTITIES.map((entity) => [entity.name[locale], entity.id]),
    }],
    output: "String",
  }),
  generator: (block, g) => [g.quote(block.getFieldValue("ENTITY")), g.Order.ATOMIC],
  docs: {
    ru: { description: "Существо из списка для блока «создать существо»." },
    "pt-br": { description: "Criatura da lista para o bloco «criar criatura»." },
  },
  examples: [
    {
      blocks: [{
        type: "mc_spawn_entity",
        inputs: { ENTITY: shadowEntity("cow"), X: shadowNumber(0), Y: shadowNumber(64), Z: shadowNumber(0) },
      }],
      python: 'существо = spawn_entity(0, 64, 0, "cow")\nyield\n',
    },
  ],
});
