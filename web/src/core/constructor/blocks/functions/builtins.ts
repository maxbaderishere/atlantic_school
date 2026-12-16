// Blockly's built-in functions: a definition (with or without a value) and its two calls. The
// definition is a generator function the scripts `yield from` (program.ts, registry.ts).
// The "if - return" block and the "allow statements" checkbox are not offered (categories.ts `hide`).

import type * as BlocklyModule from "blockly";

import { defineBlock, plug, shadowMaterial, shadowNumber } from "../../define.ts";

// Texts of the calls: Blockly puts the function's name in place of %1 (and the same text is `docs`).
const CALL_NORETURN = {
  ru: "Выполняет функцию «%1»: блоки внутри её определения.",
  "pt-br": "Executa a função «%1»: os blocos de dentro da definição dela.",
};
const CALL_RETURN = {
  ru: "Выполняет функцию «%1» и даёт значение, которое она вернула.",
  "pt-br": "Executa a função «%1» e dá o valor que ela devolveu.",
};
const DEF_NORETURN = {
  ru:
    "Свой блок — функция. Блоки внутри выполнятся, когда вызовешь её по имени. " +
    "Шестерёнка добавляет параметры: значения, которые передают в функцию.",
  "pt-br":
    "Seu próprio bloco — uma função. Os blocos de dentro são executados quando você a chama pelo nome. " +
    "A engrenagem adiciona parâmetros: valores que são passados para a função.",
};
const DEF_RETURN = {
  ru: "Функция, которая возвращает значение: её вызов можно вставить в другой блок.",
  "pt-br": "Uma função que devolve um valor: a chamada dela pode ser encaixada em outro bloco.",
};

/** place(0, <height>, 0, "stone"): the body of the examples. */
const placeAtHeight = () =>
  plug({
    type: "mc_place",
    inputs: {
      BLOCK: shadowMaterial("stone"),
      X: shadowNumber(0),
      Y: plug({ type: "variables_get", fields: { VAR: { name: "высота" } } }),
      Z: shadowNumber(0),
    },
  });

/** The definition of the example: "башня" with a parameter "высота" and a `place` inside. */
const towerDefinition = () => ({
  type: "procedures_defnoreturn",
  x: 0,
  y: 200,
  fields: { NAME: "башня" },
  extraState: { params: [{ name: "высота" }] },
  inputs: { STACK: placeAtHeight() },
});

/** Calls of the example: the function lies apart, the call is under "when run". */
const workspaceWith = (definition: Record<string, unknown>, call: Record<string, unknown>) => ({
  blocks: {
    languageVersion: 0,
    blocks: [{ type: "mc_when_run", x: 0, y: 0, next: { block: call } }, definition],
  },
});

/**
 * Hides the "allow statements" checkbox of a function with a value: the mutator's container
 * loses its STATEMENT_INPUT (as Blockly does itself for a function without a value). The body stays.
 * @param block A new `procedures_defreturn`.
 */
function hideAllowStatements(block: BlocklyModule.Block): void {
  const typed = block as BlocklyModule.Block & {
    decompose?: (workspace: BlocklyModule.Workspace) => BlocklyModule.Block;
  };
  const decompose = typed.decompose;
  if (!decompose) {
    return;
  }
  typed.decompose = function decomposeWithoutStatements(workspace) {
    const container = decompose.call(this, workspace);
    container.removeInput("STATEMENT_INPUT", true);
    return container;
  };
}

export default [
  defineBlock({
    type: "procedures_defnoreturn",
    category: "functions",
    order: 10,
    builtin: true,
    topLevel: true,
    messages: {
      ru: {
        PROCEDURES_DEFNORETURN_TITLE: "функция",
        PROCEDURES_DEFNORETURN_PROCEDURE: "сделать что-то",
        PROCEDURES_DEFNORETURN_COMMENT: "",
        PROCEDURES_DEFNORETURN_TOOLTIP: DEF_NORETURN.ru,
        PROCEDURES_CALLNORETURN_TOOLTIP: CALL_NORETURN.ru,
      },
      "pt-br": {
        PROCEDURES_DEFNORETURN_TITLE: "função",
        PROCEDURES_DEFNORETURN_PROCEDURE: "fazer algo",
        PROCEDURES_DEFNORETURN_COMMENT: "",
        PROCEDURES_DEFNORETURN_TOOLTIP: DEF_NORETURN["pt-br"],
        PROCEDURES_CALLNORETURN_TOOLTIP: CALL_NORETURN["pt-br"],
      },
    },
    docs: {
      ru: { description: DEF_NORETURN.ru },
      "pt-br": { description: DEF_NORETURN["pt-br"] },
    },
    examples: [
      {
        workspace: workspaceWith(towerDefinition(), {
          type: "procedures_callnoreturn",
          extraState: { name: "башня", params: ["высота"] },
          inputs: { ARG0: shadowNumber(3) },
        }),
        python:
          'def башня(высота):\n    yield\n    place(0, высота, 0, "stone")\n    yield\n\nyield from башня(3)\n',
      },
    ],
  }),

  defineBlock({
    type: "procedures_defreturn",
    category: "functions",
    order: 20,
    builtin: true,
    topLevel: true,
    afterInit: hideAllowStatements,
    messages: {
      ru: {
        PROCEDURES_DEFRETURN_TITLE: "функция",
        PROCEDURES_DEFRETURN_PROCEDURE: "посчитать что-то",
        PROCEDURES_DEFRETURN_COMMENT: "",
        PROCEDURES_DEFRETURN_TOOLTIP: DEF_RETURN.ru,
        PROCEDURES_CALLRETURN_TOOLTIP: CALL_RETURN.ru,
      },
      "pt-br": {
        PROCEDURES_DEFRETURN_TITLE: "função",
        PROCEDURES_DEFRETURN_PROCEDURE: "calcular algo",
        PROCEDURES_DEFRETURN_COMMENT: "",
        PROCEDURES_DEFRETURN_TOOLTIP: DEF_RETURN["pt-br"],
        PROCEDURES_CALLRETURN_TOOLTIP: CALL_RETURN["pt-br"],
      },
    },
    docs: {
      ru: { description: DEF_RETURN.ru },
      "pt-br": { description: DEF_RETURN["pt-br"] },
    },
    examples: [
      {
        workspace: workspaceWith(
          {
            type: "procedures_defreturn",
            x: 0,
            y: 200,
            fields: { NAME: "удвоить" },
            extraState: { params: [{ name: "n" }] },
            inputs: {
              RETURN: plug({
                type: "mc_math_multiply",
                inputs: {
                  A: plug({ type: "variables_get", fields: { VAR: { name: "n" } } }),
                  B: shadowNumber(2),
                },
              }),
            },
          },
          {
            type: "mc_message",
            inputs: {
              TEXT: plug({
                type: "procedures_callreturn",
                extraState: { name: "удвоить", params: ["n"] },
                inputs: { ARG0: shadowNumber(4) },
              }),
            },
          },
        ),
        python: "def удвоить(n):\n    yield\n    return n * 2\n\nmessage((yield from удвоить(4)))\nyield\n",
      },
    ],
  }),

  defineBlock({
    type: "procedures_callnoreturn",
    category: "functions",
    order: 40,
    builtin: true,
    afterInit: (block) => block.setInputsInline(true),
    // Blockly's call as a command is `имя(...)\n`, but it takes the code of the call with a value
    // from `forBlock`, which is already ours: `(yield from имя(...))\n`. A generator function is run
    // by `yield from`, so the command is that call without the parentheses.
    generator: (_block, g) => {
      const code = g.builtin() as string;
      const wrapped = /^\(yield from (.*)\)\n$/s.exec(code);
      return wrapped ? `yield from ${wrapped[1]}\n` : `yield from ${code}`;
    },
    docs: {
      ru: { description: CALL_NORETURN.ru },
      "pt-br": { description: CALL_NORETURN["pt-br"] },
    },
    examples: [
      {
        workspace: workspaceWith(towerDefinition(), {
          type: "procedures_callnoreturn",
          extraState: { name: "башня", params: ["высота"] },
          inputs: { ARG0: shadowNumber(3) },
        }),
        python:
          'def башня(высота):\n    yield\n    place(0, высота, 0, "stone")\n    yield\n\nyield from башня(3)\n',
      },
    ],
  }),

  defineBlock({
    type: "procedures_callreturn",
    category: "functions",
    order: 50,
    builtin: true,
    afterInit: (block) => block.setInputsInline(true),
    generator: (_block, g) => {
      const [code] = g.builtin() as [string, number];
      return [`(yield from ${code})`, g.Order.ATOMIC];
    },
    docs: {
      ru: { description: CALL_RETURN.ru },
      "pt-br": { description: CALL_RETURN["pt-br"] },
    },
    examples: [
      {
        workspace: workspaceWith(
          {
            type: "procedures_defreturn",
            x: 0,
            y: 200,
            fields: { NAME: "удвоить" },
            extraState: { params: [{ name: "n" }] },
            inputs: {
              RETURN: plug({
                type: "mc_math_multiply",
                inputs: {
                  A: plug({ type: "variables_get", fields: { VAR: { name: "n" } } }),
                  B: shadowNumber(2),
                },
              }),
            },
          },
          {
            type: "mc_message",
            inputs: {
              TEXT: plug({
                type: "procedures_callreturn",
                extraState: { name: "удвоить", params: ["n"] },
                inputs: { ARG0: shadowNumber(4) },
              }),
            },
          },
        ),
        python: "def удвоить(n):\n    yield\n    return n * 2\n\nmessage((yield from удвоить(4)))\nyield\n",
      },
    ],
  }),
];
