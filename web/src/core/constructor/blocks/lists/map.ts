// "Turn each item": a new list made by a rule, [expr for item in list]. The old list stays as it was.

import { defineBlock, plug, shadowNumber } from "../../define.ts";
import type { BlocklyJson } from "../../define.ts";

/** Variable the rule uses, by language; the student may pick another variable. */
const DEFAULT_VARIABLE = { ru: "элемент", "pt-br": "item" };

const LIST: BlocklyJson = {
  type: "variables_set",
  fields: { VAR: { name: "список" } },
  inputs: {
    VALUE: plug({
      type: "lists_create_with",
      extraState: { itemCount: 3 },
      inputs: { ADD0: shadowNumber(1), ADD1: shadowNumber(2), ADD2: shadowNumber(3) },
    }),
  },
};

export default defineBlock({
  type: "mc_list_map",
  category: "lists",
  order: 100,
  definition: ({ locale }) => ({
    message0: "%{BKY_MC_LIST_MAP}",
    args0: [
      { type: "field_variable", name: "VAR", variable: DEFAULT_VARIABLE[locale] },
      { type: "input_value", name: "LIST", check: "Array" },
      { type: "input_value", name: "EXPR" },
    ],
    inputsInline: true,
    output: "Array",
  }),
  generator: (block, g) => [
    `[${g.value(block, "EXPR", g.Order.NONE, "None")} for ${g.variable(block, "VAR")} in ${g.value(block, "LIST", g.Order.CONDITIONAL, "[]")}]`,
    g.Order.ATOMIC,
  ],
  messages: {
    ru: { MC_LIST_MAP: "каждый %1 из %2 превратить в %3" },
    "pt-br": { MC_LIST_MAP: "cada %1 de %2 vira %3" },
  },
  docs: {
    ru: {
      description: "Делает новый список: каждый элемент превращается по правилу. Старый список не меняется.",
      args: {
        VAR: "переменная, в которой лежит текущий элемент",
        LIST: "список",
        EXPR: "во что превратить элемент",
      },
    },
    "pt-br": {
      description: "Faz uma lista nova: cada item vira outro pela regra. A lista antiga não muda.",
      args: { VAR: "variável que guarda o item atual", LIST: "lista", EXPR: "no que o item se transforma" },
    },
  },
  examples: [
    {
      blocks: [
        LIST,
        {
          type: "mc_message",
          inputs: {
            TEXT: plug({
              type: "mc_list_map",
              fields: { VAR: { name: "элемент" } },
              inputs: {
                LIST: plug({ type: "variables_get", fields: { VAR: { name: "список" } } }),
                EXPR: plug({
                  type: "mc_math_multiply",
                  inputs: {
                    A: plug({ type: "variables_get", fields: { VAR: { name: "элемент" } } }),
                    B: shadowNumber(2),
                  },
                }),
              },
            }),
          },
        },
      ],
      python: "список = [1, 2, 3]\nmessage([элемент * 2 for элемент in список])\nyield\n",
    },
  ],
});
