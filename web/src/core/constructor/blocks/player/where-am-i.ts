// "Where am I": puts the player's position into five variables,
// x, y, z, yaw, pitch = mc.get_player_pos(). The variables are then used like any other.

import { defineBlock, plug, shadowNumber } from "../../define.ts";

/** Field name -> variable the block creates; the student may pick another variable. */
const VARIABLES = { X: "x", Y: "y", Z: "z", YAW: "yaw", PITCH: "pitch" };

export default defineBlock({
  type: "mc_where_am_i",
  category: "player",
  order: 20,
  python: ["get_player_pos"],
  definition: {
    message0: "%{BKY_MC_WHERE_AM_I}",
    message1: "%1 %2 %3 %4 %5",
    args1: Object.entries(VARIABLES).map(([name, variable]) => ({ type: "field_variable", name, variable })),
    previousStatement: null,
    nextStatement: null,
  },
  generator: (block, g) => {
    const names = Object.keys(VARIABLES)
      .map((name) => g.variable(block, name))
      .join(", ");
    return `${names} = get_player_pos()\n`;
  },
  messages: {
    ru: { MC_WHERE_AM_I: "где я: запомнить в переменные" },
    "pt-br": { MC_WHERE_AM_I: "onde estou: guardar nas variáveis" },
  },
  docs: {
    ru: {
      description:
        "Запоминает, где стоит твой игрок: x, y, z и куда он смотрит (yaw — поворот, " +
        "pitch — наклон). Потом бери эти переменные из «Переменных».",
      args: { X: "x игрока", Y: "высота y", Z: "z игрока", YAW: "поворот головы", PITCH: "наклон головы" },
    },
    "pt-br": {
      description:
        "Guarda onde o seu jogador está: x, y, z e para onde olha (yaw — giro, " +
        "pitch — inclinação). Depois use essas variáveis em «Variáveis».",
      args: {
        X: "x do jogador",
        Y: "altura y",
        Z: "z do jogador",
        YAW: "giro da cabeça",
        PITCH: "inclinação da cabeça",
      },
    },
  },
  examples: [
    {
      blocks: [
        { type: "mc_where_am_i" },
        {
          type: "mc_teleport",
          inputs: {
            X: plug({ type: "variables_get", fields: { VAR: { name: "x" } } }),
            Y: plug({
              type: "math_arithmetic",
              fields: { OP: "ADD" },
              inputs: {
                A: plug({ type: "variables_get", fields: { VAR: { name: "y" } } }),
                B: shadowNumber(10),
              },
            }),
            Z: plug({ type: "variables_get", fields: { VAR: { name: "z" } } }),
          },
        },
      ],
      python: "x, y, z, yaw, pitch = get_player_pos()\nyield\nteleport(x, y + 10, z)\nyield\n",
    },
  ],
});
