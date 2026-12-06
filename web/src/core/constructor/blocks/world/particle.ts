// "Particle": particles picked from the list in shared/particles.js, as their short id.

import { defineBlock, shadowNumber, shadowOption } from "../../define.ts";
import type { BlocklyJson } from "../../define.ts";
import { PARTICLES } from "../../../shared/particles.ts";

/**
 * Particles the student can change in place.
 * @throws {Error} `id` is not one of the dropdown's options.
 */
export function shadowParticle(id: string): BlocklyJson {
  return shadowOption(
    {
      helper: "shadowParticle",
      type: "mc_particle",
      field: "PARTICLE",
      options: PARTICLES.map((p) => p.id),
      source: "shared/particles.ts",
    },
    id,
  );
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
