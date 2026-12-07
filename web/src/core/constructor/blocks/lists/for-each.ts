// "For each item of a list": for item in list. The body goes through g.loopBody like every loop.

import { defineBlock, plug, shadowNumber } from "../../define.ts";
import type { BlocklyJson } from "../../define.ts";

/** Variable the loop sets, by language; the student may pick another variable. */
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
  type: "mc_list_for_each",
  category: "lists",
  order: 15,
  definition: ({ locale }) => ({
    message0: "%{BKY_MC_LIST_FOR_EACH}",
    args0: [
      { type: "field_variable", name: "VAR", variable: DEFAULT_VARIABLE[locale] },
      { type: "input_value", name: "LIST", check: "Array" },
    ],
    message1: "%1",
    args1: [{ type: "input_statement", name: "DO" }],
    previousStatement: null,
    nextStatement: null,
  }),
  generator: (block, g) =>
    `for ${g.variable(block, "VAR")} in ${g.value(block, "LIST", g.Order.NONE, "[]")}:\n${g.loopBody(block, "DO")}`,
  messages: {
    ru: { MC_LIST_FOR_EACH: "для каждого %1 из %2" },
    "pt-br": { MC_LIST_FOR_EACH: "para cada %1 de %2" },
  },
  docs: {
    ru: {
      description:
        "Повторяет блоки внутри для каждого элемента списка по порядку: переменная по очереди равна каждому элементу.",
      args: { VAR: "переменная, в которой лежит текущий элемент", LIST: "список" },
    },
    "pt-br": {
      description:
        "Repete os blocos de dentro para cada item da lista, em ordem: a variável vale cada item na sua vez.",
      args: { VAR: "variável que guarda o item atual", LIST: "lista" },
    },
  },
  examples: [
    {
      blocks: [
        LIST,
        {
          type: "mc_list_for_each",
          fields: { VAR: { name: "элемент" } },
          inputs: {
            LIST: plug({ type: "variables_get", fields: { VAR: { name: "список" } } }),
            DO: plug({
              type: "mc_message",
              inputs: { TEXT: plug({ type: "variables_get", fields: { VAR: { name: "элемент" } } }) },
            }),
          },
        },
      ],
      python: "список = [1, 2, 3]\nfor элемент in список:\n    yield\n    message(элемент)\n    yield\n",
    },
  ],
});
