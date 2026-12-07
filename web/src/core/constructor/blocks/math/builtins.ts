// Blockly's math blocks: numbers, remainder, absolute value, random whole number.

import { defineBlock, plug, shadowNumber, type BlocklyJson } from "../../define.ts";

/**
 * "message(<expression>)", for examples of value blocks.
 */
const show = (block: BlocklyJson): BlocklyJson[] => [{ type: "mc_message", inputs: { TEXT: plug(block) } }];

export default [
  defineBlock({
    type: "math_number",
    category: "math",
    order: 10,
    builtin: true,
    toolbox: { fields: { NUM: 0 } },
    docs: {
      ru: { description: "Число. Можно дробное: 2.5." },
      "pt-br": { description: "Um número. Pode ser fracionado: 2.5." },
    },
    examples: [
      { blocks: show({ type: "math_number", fields: { NUM: -2.5 } }), python: "message(-2.5)\nyield\n" },
    ],
  }),

  defineBlock({
    type: "math_modulo",
    category: "math",
    order: 30,
    builtin: true,
    toolbox: { inputs: { DIVIDEND: shadowNumber(7), DIVISOR: shadowNumber(2) } },
    docs: {
      ru: { description: "Остаток от деления: 7 и 2 дают 1. Удобно проверять чётность." },
      "pt-br": { description: "Resto da divisão: 7 e 2 dão 1. Bom para ver se é par." },
    },
    examples: [
      {
        blocks: show({
          type: "math_modulo",
          inputs: { DIVIDEND: shadowNumber(7), DIVISOR: shadowNumber(2) },
        }),
        python: "message(7 % 2)\nyield\n",
      },
    ],
  }),

  defineBlock({
    type: "math_single",
    category: "math",
    // After the blocks of their own (abs, sqrt, minus, round): only ln, log10, e^, 10^ are left here
    order: 48,
    builtin: true,
    // Blockly writes math.fabs(x), which turns whole numbers into 3.0; abs() keeps them whole
    generator: (block, g) =>
      block.getFieldValue("OP") === "ABS"
        ? [`abs(${g.value(block, "NUM")})`, g.Order.FUNCTION_CALL]
        : g.builtin(),
    toolbox: { fields: { OP: "LN" }, inputs: { NUM: shadowNumber(1) } },
    docs: {
      ru: { description: "Другие функции числа: ln, log10, e в степени, 10 в степени. Выбираются в списке." },
      "pt-br": {
        description: "Valor absoluto (sem o sinal de menos) e outras funções: raiz, potência de dez…",
      },
    },
    examples: [
      {
        blocks: show({ type: "math_single", fields: { OP: "ABS" }, inputs: { NUM: shadowNumber(-5) } }),
        python: "message(abs(-5))\nyield\n",
      },
      {
        blocks: show({ type: "math_single", fields: { OP: "ROOT" }, inputs: { NUM: shadowNumber(9) } }),
        python: "message(math.sqrt(9))\nyield\n",
      },
    ],
  }),

  defineBlock({
    type: "math_random_int",
    category: "math",
    order: 50,
    builtin: true,
    toolbox: { inputs: { FROM: shadowNumber(1), TO: shadowNumber(6) } },
    docs: {
      ru: { description: "Случайное целое число от и до, оба края включены." },
      "pt-br": { description: "Um número inteiro aleatório de … até …, incluindo os dois." },
    },
    examples: [
      {
        blocks: show({ type: "math_random_int", inputs: { FROM: shadowNumber(1), TO: shadowNumber(6) } }),
        python: "message(random.randint(1, 6))\nyield\n",
      },
    ],
  }),
];
