// "Length of a list": len(list).

import { defineBlock, plug } from "../../define.ts";
import { filledList, filledListPython } from "./empty.ts";

export default defineBlock({
  type: "mc_list_length",
  category: "lists",
  order: 40,
  definition: {
    message0: "%{BKY_MC_LIST_LENGTH}",
    args0: [{ type: "input_value", name: "LIST", check: "Array" }],
    inputsInline: true,
    output: "Number",
  },
  generator: (block, g) => [`len(${g.value(block, "LIST", g.Order.NONE, "[]")})`, g.Order.FUNCTION_CALL],
  messages: {
    ru: { MC_LIST_LENGTH: "длина %1" },
    "pt-br": { MC_LIST_LENGTH: "tamanho de %1" },
  },
  docs: {
    ru: { description: "Сколько элементов в списке.", args: { LIST: "список" } },
    "pt-br": { description: "Quantos itens tem na lista.", args: { LIST: "lista" } },
  },
  examples: [
    {
      blocks: [
        ...filledList(1, 2, 3),
        {
          type: "mc_message",
          inputs: {
            TEXT: plug({
              type: "mc_list_length",
              inputs: { LIST: plug({ type: "variables_get", fields: { VAR: { name: "список" } } }) },
            }),
          },
        },
      ],
      python: filledListPython(1, 2, 3) + "message(len(список))\nyield\n",
    },
  ],
});
