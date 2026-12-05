// "Sound": mc.play_sound(x, y, z, sound, pitch=...), heard by the players nearby.

import { defineBlock, shadowNumber } from "../../define.ts";
import { shadowSound } from "./sound.ts";

export default defineBlock({
  type: "mc_play_sound",
  category: "world",
  order: 90,
  python: ["play_sound"],
  definition: {
    message0: "%{BKY_MC_PLAY_SOUND}",
    args0: [
      { type: "input_value", name: "SOUND", check: "String" },
      { type: "input_value", name: "PITCH", check: "Number" },
      { type: "input_value", name: "X", check: "Number" },
      { type: "input_value", name: "Y", check: "Number" },
      { type: "input_value", name: "Z", check: "Number" },
    ],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
  },
  generator: (block, g) => {
    const x = g.value(block, "X");
    const y = g.value(block, "Y");
    const z = g.value(block, "Z");
    const sound = g.value(block, "SOUND", g.Order.NONE, '"entity.cat.ambient"');
    const pitch = g.value(block, "PITCH", g.Order.NONE, "1");
    return `play_sound(${x}, ${y}, ${z}, ${sound}, pitch=${pitch})\n`;
  },
  toolbox: {
    inputs: {
      SOUND: shadowSound("entity.cat.ambient"),
      PITCH: shadowNumber(1),
      X: shadowNumber(0),
      Y: shadowNumber(70),
      Z: shadowNumber(0),
    },
  },
  messages: {
    ru: { MC_PLAY_SOUND: "звук %1 тон %2 в x %3 y %4 z %5" },
    "pt-br": { MC_PLAY_SOUND: "som %1 tom %2 em x %3 y %4 z %5" },
  },
  docs: {
    ru: {
      description:
        "Играет звук в точке мира, его слышат игроки рядом. Тон от 0.5 (низко) до 2 (высоко), " +
        "1 — звук как есть. С нотой и разным тоном можно сыграть мелодию.",
      args: { SOUND: "какой звук", PITCH: "тон", X: "координата x", Y: "высота y", Z: "координата z" },
    },
    "pt-br": {
      description:
        "Toca um som num ponto do mundo; os jogadores por perto ouvem. Tom de 0.5 (grave) a 2 (agudo), " +
        "1 é o som normal. Com uma nota e tons diferentes dá para tocar uma melodia.",
      args: { SOUND: "que som", PITCH: "tom", X: "coordenada x", Y: "altura y", Z: "coordenada z" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "mc_play_sound",
          inputs: {
            SOUND: shadowSound("block.note_block.harp"),
            PITCH: shadowNumber(1.5),
            X: shadowNumber(0),
            Y: shadowNumber(64),
            Z: shadowNumber(0),
          },
        },
      ],
      python: 'play_sound(0, 64, 0, "block.note_block.harp", pitch=1.5)\nyield\n',
    },
  ],
});
