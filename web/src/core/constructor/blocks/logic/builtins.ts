// Blockly's logic blocks: if / else if / else, comparisons, and / or, not, true / false.

import { defineBlock, plug, shadowNumber, shadowText } from "../../define.ts";

/** message("<text>"), for the branches of examples. */
const say = (text: string) => plug({ type: "mc_message", inputs: { TEXT: shadowText(text) } });

/** A comparison of two numbers, for the conditions of examples. */
const compare = (op: string, a: number, b: number) =>
  plug({
    type: "logic_compare",
    fields: { OP: op },
    inputs: { A: shadowNumber(a), B: shadowNumber(b) },
  });

export default [
  defineBlock({
    type: "controls_if",
    category: "logic",
    order: 10,
    builtin: true,
    // Two entries: "if" and "if / else"; more branches come from the gear icon
    toolbox: [{}, { extraState: { hasElse: true } }],
    // Without Blockly's "do" after the condition: the block is shorter
    messages: {
      ru: { CONTROLS_IF_MSG_THEN: "" },
      "pt-br": { CONTROLS_IF_MSG_THEN: "" },
    },
    docs: {
      ru: {
        description:
          "Выполняет блоки внутри, только если условие верно. Шестерёнка добавляет «иначе если» и «иначе».",
      },
      "pt-br": {
        description:
          "Executa os blocos de dentro só se a condição for verdadeira. A engrenagem adiciona «senão se» e «senão».",
      },
    },
    examples: [
      {
        blocks: [
          {
            type: "controls_if",
            extraState: { elseIfCount: 1, hasElse: true },
            inputs: {
              IF0: compare("LT", 1, 2),
              DO0: say("a"),
              IF1: compare("GTE", 1, 2),
              DO1: say("b"),
              ELSE: say("c"),
            },
          },
        ],
        python:
          'if 1 < 2:\n    message("a")\n    yield\nelif 1 >= 2:\n    message("b")\n    yield\nelse:\n    message("c")\n    yield\n',
      },
    ],
  }),

  defineBlock({
    type: "logic_compare",
    category: "logic",
    order: 20,
    builtin: true,
    toolbox: { fields: { OP: "EQ" } },
    docs: {
      ru: { description: "Сравнивает два значения: =, ≠, <, ≤, >, ≥." },
      "pt-br": { description: "Compara dois valores: =, ≠, <, ≤, >, ≥." },
    },
    examples: [
      {
        blocks: [{ type: "controls_if", inputs: { IF0: compare("NEQ", 3, 4), DO0: say("yes") } }],
        python: 'if 3 != 4:\n    message("yes")\n    yield\n',
      },
    ],
  }),

  defineBlock({
    type: "logic_operation",
    category: "logic",
    order: 30,
    builtin: true,
    toolbox: { fields: { OP: "AND" } },
    docs: {
      ru: { description: "«и» — верно, когда верны оба условия. «или» — когда верно хотя бы одно." },
      "pt-br": {
        description: "«e» — verdadeiro quando as duas condições são. «ou» — quando pelo menos uma é.",
      },
    },
    examples: [
      {
        blocks: [
          {
            type: "controls_if",
            inputs: {
              IF0: plug({
                type: "logic_operation",
                fields: { OP: "OR" },
                inputs: { A: compare("GT", 1, 0), B: compare("LTE", 2, 0) },
              }),
              DO0: say("ok"),
            },
          },
        ],
        python: 'if 1 > 0 or 2 <= 0:\n    message("ok")\n    yield\n',
      },
    ],
  }),

  defineBlock({
    type: "logic_negate",
    category: "logic",
    order: 40,
    builtin: true,
    docs: {
      ru: { description: "«не» переворачивает условие: истина становится ложью и наоборот." },
      "pt-br": { description: "«não» inverte a condição: verdadeiro vira falso e vice-versa." },
    },
    examples: [
      {
        blocks: [
          {
            type: "controls_if",
            inputs: {
              IF0: plug({ type: "logic_negate", inputs: { BOOL: compare("EQ", 1, 2) } }),
              DO0: say("ok"),
            },
          },
        ],
        python: 'if not 1 == 2:\n    message("ok")\n    yield\n',
      },
    ],
  }),

  defineBlock({
    type: "logic_boolean",
    category: "logic",
    order: 50,
    builtin: true,
    toolbox: { fields: { BOOL: "TRUE" } },
    docs: {
      ru: { description: "Истина или ложь." },
      "pt-br": { description: "Verdadeiro ou falso." },
    },
    examples: [
      {
        blocks: [
          {
            type: "mc_message",
            inputs: { TEXT: plug({ type: "logic_boolean", fields: { BOOL: "FALSE" } }) },
          },
        ],
        python: "message(False)\nyield\n",
      },
    ],
  }),
];
