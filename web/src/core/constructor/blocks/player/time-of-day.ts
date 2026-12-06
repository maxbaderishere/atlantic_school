// "Time of day ▼": a name set_time takes (mc.player.TIMES_OF_DAY), for the "my time" block.

import { defineBlock } from "../../define.ts";
import type { Locale } from "../../../shared/locale.ts";

/** Value -> what the student reads; the order of the dropdown. */
const TIMES: Record<string, Record<Locale, string>> = {
  day: { ru: "утро", "pt-br": "manhã" },
  noon: { ru: "полдень", "pt-br": "meio-dia" },
  night: { ru: "ночь", "pt-br": "noite" },
  midnight: { ru: "полночь", "pt-br": "meia-noite" },
};

/**
 * A time of day the student can change in place.
 * @param {keyof typeof TIMES} time
 * @returns {object}
 */
export function shadowTimeOfDay(time: string) {
  return { shadow: { type: "mc_time_of_day", fields: { TIME: time } } };
}

export default defineBlock({
  type: "mc_time_of_day",
  category: "player",
  order: 35,
  definition: ({ locale }) => ({
    message0: "%1",
    args0: [
      {
        type: "field_dropdown",
        name: "TIME",
        options: Object.entries(TIMES).map(([value, name]) => [name[locale], value]),
      },
    ],
    output: "String",
  }),
  generator: (block, g) => [g.quote(block.getFieldValue("TIME") as string), g.Order.ATOMIC],
  docs: {
    ru: { description: "Время суток для блока «установить время суток»." },
    "pt-br": { description: "Hora do dia para o bloco «minha hora do dia»." },
  },
  examples: [
    {
      blocks: [{ type: "mc_set_time", inputs: { TIME: shadowTimeOfDay("midnight") } }],
      python: 'set_time("midnight")\nyield\n',
    },
  ],
});
