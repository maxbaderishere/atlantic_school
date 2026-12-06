// "My weather": mc.set_weather(weather), seen only by the student; the others keep the world's.

import { defineBlock } from "../../define.ts";

/** Value -> what the student reads. No thunderstorm: Bukkit has none for one player. */
const WEATHERS = {
  clear: { ru: "ясно", "pt-br": "céu limpo" },
  rain: { ru: "дождь", "pt-br": "chuva" },
};

export default defineBlock({
  type: "mc_set_weather",
  category: "player",
  order: 50,
  python: ["set_weather"],
  definition: ({ locale }) => ({
    message0: "%{BKY_MC_SET_WEATHER}",
    args0: [
      {
        type: "field_dropdown",
        name: "WEATHER",
        options: Object.entries(WEATHERS).map(([value, name]) => [name[locale], value]),
      },
    ],
    previousStatement: null,
    nextStatement: null,
  }),
  generator: (block, g) => `set_weather(${g.quote(block.getFieldValue("WEATHER") as string)})\n`,
  toolbox: { fields: { WEATHER: "rain" } },
  messages: {
    ru: { MC_SET_WEATHER: "установить погоду %1" },
    "pt-br": { MC_SET_WEATHER: "meu tempo %1" },
  },
  docs: {
    ru: {
      description:
        "Меняет погоду только для тебя, у других игроков она прежняя. Там, где холодно, дождь " +
        "идёт снегом. Вернуть погоду мира — блок «обычная погода».",
      args: { WEATHER: "какая погода" },
    },
    "pt-br": {
      description:
        "Muda o tempo só para você; para os outros jogadores ele continua igual. Onde é frio, a chuva " +
        "vira neve. Para voltar ao tempo do mundo — bloco «tempo normal».",
      args: { WEATHER: "que tempo" },
    },
  },
  examples: [
    {
      blocks: [{ type: "mc_set_weather", fields: { WEATHER: "rain" } }],
      python: 'set_weather("rain")\nyield\n',
    },
    {
      blocks: [{ type: "mc_set_weather", fields: { WEATHER: "clear" } }],
      python: 'set_weather("clear")\nyield\n',
    },
  ],
});
