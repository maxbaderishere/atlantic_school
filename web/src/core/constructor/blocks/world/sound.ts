// "Sound": a sound picked from the list in shared/sounds.js, as its id.

import { defineBlock, shadowNumber } from "../../define.ts";
import { SOUNDS } from "../../../shared/sounds.ts";

/**
 * A sound the student can change in place.
 * @param {string} id Sound id from shared/sounds.js.
 * @returns {object}
 */
export function shadowSound(id: string) {
  return { shadow: { type: "mc_sound", fields: { SOUND: id } } };
}

export default defineBlock({
  type: "mc_sound",
  category: "world",
  order: 95,
  definition: ({ locale }) => ({
    message0: "%1",
    args0: [
      {
        type: "field_dropdown",
        name: "SOUND",
        options: SOUNDS.map((sound) => [sound.name[locale], sound.id]),
      },
    ],
    output: "String",
  }),
  generator: (block, g) => [g.quote(block.getFieldValue("SOUND") as string), g.Order.ATOMIC],
  docs: {
    ru: { description: "Звук из списка для блока «звук»." },
    "pt-br": { description: "Som da lista para o bloco «som»." },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_play_sound",
          inputs: {
            SOUND: shadowSound("entity.cow.ambient"),
            PITCH: shadowNumber(1),
            X: shadowNumber(0),
            Y: shadowNumber(64),
            Z: shadowNumber(0),
          },
        },
      ],
      python: 'play_sound(0, 64, 0, "entity.cow.ambient", pitch=1)\nyield\n',
    },
  ],
});
