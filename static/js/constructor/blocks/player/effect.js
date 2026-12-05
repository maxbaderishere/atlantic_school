// "Effect": a potion effect picked from the list in shared/effects.js, as its id.

import { defineBlock, shadowNumber } from "../../define.js";
import { EFFECTS } from "../../../shared/effects.js";

/**
 * An effect the student can change in place.
 * @param {string} id Effect id from shared/effects.js.
 * @returns {object}
 */
export function shadowEffect(id) {
  return { shadow: { type: "mc_effect", fields: { EFFECT: id } } };
}

export default defineBlock({
  type: "mc_effect",
  category: "player",
  order: 135,
  definition: ({ locale }) => ({
    message0: "%1",
    args0: [{
      type: "field_dropdown",
      name: "EFFECT",
      options: EFFECTS.map((effect) => [effect.name[locale], effect.id]),
    }],
    output: "String",
  }),
  generator: (block, g) => [g.quote(block.getFieldValue("EFFECT")), g.Order.ATOMIC],
  docs: {
    ru: { description: "Эффект зелья из списка для блоков «эффект» и «снять эффект»." },
    "pt-br": { description: "Efeito de poção da lista para os blocos «efeito» e «tirar efeito»." },
  },
  examples: [
    {
      blocks: [{
        type: "mc_add_effect",
        inputs: { EFFECT: shadowEffect("night_vision"), SECONDS: shadowNumber(60), LEVEL: shadowNumber(1) },
      }],
      python: 'effect("night_vision", 60, 1)\nyield\n',
    },
  ],
});
