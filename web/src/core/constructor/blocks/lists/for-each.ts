// "For each item of a list": for item in list. The body goes through g.loopBody like every loop.

import { defineBlock, plug } from "../../define.ts";
import { filledList, filledListPython } from "./empty.ts";

/** Variable the loop sets, by language; the student may pick another variable. */
const DEFAULT_VARIABLE = { ru: "элемент", "pt-br": "item" };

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
        ...filledList(1, 2, 3),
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
      python:
        filledListPython(1, 2, 3) + "for элемент in список:\n    yield\n    message(элемент)\n    yield\n",
    },
  ],
});
