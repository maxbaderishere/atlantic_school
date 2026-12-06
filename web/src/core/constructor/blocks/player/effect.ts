// "Effect": a potion effect picked from the list in shared/effects.js, as its id.

import { defineBlock, shadowNumber, shadowOption } from "../../define.ts";
import type { BlocklyJson } from "../../define.ts";
import { EFFECTS } from "../../../shared/effects.ts";

/**
 * An effect the student can change in place.
 * @throws {Error} `id` is not one of the dropdown's options.
 */
export function shadowEffect(id: string): BlocklyJson {
  return shadowOption(
    {
      helper: "shadowEffect",
      type: "mc_effect",
      field: "EFFECT",
      options: EFFECTS.map((e) => e.id),
      source: "shared/effects.ts",
    },
    id,
  );
}

export default defineBlock({
  type: "mc_effect",
  category: "player",
  order: 135,
  definition: ({ locale }) => ({
    message0: "%1",
    args0: [
      {
        type: "field_dropdown",
        name: "EFFECT",
        options: EFFECTS.map((effect) => [effect.name[locale], effect.id]),
      },
    ],
    output: "String",
  }),
  generator: (block, g) => [g.quote(block.getFieldValue("EFFECT") as string), g.Order.ATOMIC],
  docs: {
    ru: { description: "Эффект зелья из списка для блоков «эффект» и «снять эффект»." },
    "pt-br": { description: "Efeito de poção da lista para os blocos «efeito» e «tirar efeito»." },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_add_effect",
          inputs: { EFFECT: shadowEffect("night_vision"), SECONDS: shadowNumber(60), LEVEL: shadowNumber(1) },
        },
      ],
      python: 'effect("night_vision", 60, 1)\nyield\n',
    },
  ],
});
