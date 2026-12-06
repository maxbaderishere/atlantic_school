// "Entity": an entity type picked from the list in shared/entities.ts, as its short id.

import { defineBlock, shadowNumber, shadowOption } from "../../define.ts";
import type { BlocklyJson } from "../../define.ts";
import { ENTITIES } from "../../../shared/entities.ts";

/**
 * Entity types the student can change in place.
 * @throws {Error} `id` is not one of the dropdown's options.
 */
export function shadowEntity(id: string): BlocklyJson {
  return shadowOption(
    {
      helper: "shadowEntity",
      type: "mc_entity",
      field: "ENTITY",
      options: ENTITIES.map((e) => e.id),
      source: "shared/entities.ts",
    },
    id,
  );
}

export default defineBlock({
  type: "mc_entity",
  category: "entities",
  order: 20,
  definition: ({ locale }) => ({
    message0: "%1",
    args0: [
      {
        type: "field_dropdown",
        name: "ENTITY",
        options: ENTITIES.map((entity) => [entity.name[locale], entity.id]),
      },
    ],
    output: "String",
  }),
  generator: (block, g) => [g.quote(block.getFieldValue("ENTITY") as string), g.Order.ATOMIC],
  docs: {
    ru: { description: "Существо из списка для блока «создать существо»." },
    "pt-br": { description: "Criatura da lista para o bloco «criar criatura»." },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_spawn_entity",
          inputs: {
            ENTITY: shadowEntity("cow"),
            X: shadowNumber(0),
            Y: shadowNumber(64),
            Z: shadowNumber(0),
          },
        },
      ],
      python: 'существо = spawn_entity(0, 64, 0, "cow")\nyield\n',
    },
  ],
});
