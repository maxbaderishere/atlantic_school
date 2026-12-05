// "How many do I have": mc.get_inventory().get(item, 0), armour included.

import { defineBlock, plug, shadowMaterial, shadowNumber } from "../../define.ts";
import { shadowItem } from "../world/item.ts";

export default defineBlock({
  type: "mc_item_count",
  category: "player",
  order: 100,
  python: ["get_inventory"],
  definition: {
    message0: "%{BKY_MC_ITEM_COUNT}",
    args0: [{ type: "input_value", name: "ITEM", check: "String" }],
    inputsInline: true,
    output: "Number",
  },
  generator: (block, g) => {
    const item = g.value(block, "ITEM", g.Order.NONE, '"diamond"');
    return [`get_inventory().get(${item}, 0)`, g.Order.FUNCTION_CALL];
  },
  toolbox: { inputs: { ITEM: shadowItem("diamond") } },
  messages: {
    ru: { MC_ITEM_COUNT: "сколько у меня %1" },
    "pt-br": { MC_ITEM_COUNT: "quantos eu tenho de %1" },
  },
  docs: {
    ru: {
      description: "Сколько таких предметов в твоём инвентаре, броня тоже считается. Если нет ни одного — 0.",
      args: { ITEM: "какой предмет" },
    },
    "pt-br": {
      description:
        "Quantos itens desse tipo tem no seu inventário, a armadura também conta. Se não tem nenhum, 0.",
      args: { ITEM: "que item" },
    },
  },
  examples: [
    {
      blocks: [
        {
          type: "controls_if",
          inputs: {
            IF0: plug({
              type: "logic_compare",
              fields: { OP: "LT" },
              inputs: {
                A: plug({ type: "mc_item_count", inputs: { ITEM: shadowMaterial("torch") } }),
                B: shadowNumber(10),
              },
            }),
            DO0: plug({
              type: "mc_give",
              inputs: { COUNT: shadowNumber(10), ITEM: shadowMaterial("torch") },
            }),
          },
        },
      ],
      python: 'if get_inventory().get("torch", 0) < 10:\n    give("torch", 10)\n    yield\n',
    },
  ],
});
