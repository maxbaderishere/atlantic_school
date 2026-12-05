// "Particle": particles picked from the list in shared/particles.js, as their short id.

import { defineBlock, shadowNumber } from "../../define.ts";
import { PARTICLES } from "../../../shared/particles.ts";

/**
 * Particles the student can change in place.
 * @param {string} id Short id from shared/particles.js.
 * @returns {object}
 */
export function shadowParticle(id: string) {
  return { shadow: { type: "mc_particle", fields: { PARTICLE: id } } };
}

export default defineBlock({
  type: "mc_particle",
  category: "world",
  order: 85,
  definition: ({ locale }) => ({
    message0: "%1",
    args0: [
      {
        type: "field_dropdown",
        name: "PARTICLE",
        options: PARTICLES.map((particle) => [particle.name[locale], particle.id]),
      },
    ],
    output: "String",
  }),
  generator: (block, g) => [g.quote(block.getFieldValue("PARTICLE") as string), g.Order.ATOMIC],
  docs: {
    ru: { description: "Частицы из списка для блока «частицы»." },
    "pt-br": { description: "Partículas da lista para o bloco «partículas»." },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_spawn_particle",
          inputs: {
            PARTICLE: shadowParticle("note"),
            COUNT: shadowNumber(5),
            X: shadowNumber(0),
            Y: shadowNumber(64),
            Z: shadowNumber(0),
          },
        },
      ],
      python: 'spawn_particle(0, 64, 0, "note", 5)\nyield\n',
    },
  ],
});
