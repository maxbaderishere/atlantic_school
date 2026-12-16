// "Turn each item": a new list made by a rule, [expr for item in list]. The old list stays as it was.

import { defineBlock, plug, shadowNumber } from "../../define.ts";
import { filledList, filledListPython } from "./empty.ts";

/** Variable the rule uses, by language; the student may pick another variable. */
const DEFAULT_VARIABLE = { ru: "элемент", "pt-br": "item" };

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
    `[${g.noYield(g.value(block, "EXPR", g.Order.NONE, "None"))} for ${g.variable(block, "VAR")} in ${g.value(block, "LIST", g.Order.CONDITIONAL, "[]")}]`,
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
        ...filledList(1, 2, 3),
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
      python: filledListPython(1, 2, 3) + "message([элемент * 2 for элемент in список])\nyield\n",
    },
    {
      workspace: {
        blocks: {
          languageVersion: 0,
          blocks: [
            {
              type: "mc_when_run",
              x: 0,
              y: 0,
              next: {
                block: {
                  type: "mc_message",
                  inputs: {
                    TEXT: plug({
                      type: "mc_list_map",
                      fields: { VAR: { name: "элемент" } },
                      inputs: {
                        LIST: plug({ type: "variables_get", fields: { VAR: { name: "список" } } }),
                        EXPR: plug({
                          type: "procedures_callreturn",
                          extraState: { name: "квадрат", params: ["n"] },
                          inputs: {
                            ARG0: plug({ type: "variables_get", fields: { VAR: { name: "элемент" } } }),
                          },
                        }),
                      },
                    }),
                  },
                },
              },
            },
            {
              type: "procedures_defreturn",
              x: 0,
              y: 200,
              fields: { NAME: "квадрат" },
              extraState: { params: [{ name: "n" }] },
              inputs: {
                RETURN: plug({
                  type: "mc_math_multiply",
                  inputs: {
                    A: plug({ type: "variables_get", fields: { VAR: { name: "n" } } }),
                    B: plug({ type: "variables_get", fields: { VAR: { name: "n" } } }),
                  },
                }),
              },
            },
          ],
        },
      },
      python:
        "def квадрат(n):\n    global элемент, список\n    yield\n    return n * n\n\n" +
        "message([call_now(квадрат(элемент)) for элемент in список])\nyield\n",
    },
  ],
});
