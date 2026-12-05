// Blockly's math blocks: numbers, + − × ÷ ^, remainder, absolute value, random whole number.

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
    type: "math_arithmetic",
    category: "math",
    order: 20,
    builtin: true,
    toolbox: { fields: { OP: "ADD" }, inputs: { A: shadowNumber(1), B: shadowNumber(1) } },
    docs: {
      ru: {
        description: "Сложение, вычитание, умножение, деление и степень. Деление даёт дробь: 7 ÷ 2 = 3.5.",
      },
      "pt-br": {
        description: "Soma, subtração, multiplicação, divisão e potência. A divisão dá fração: 7 ÷ 2 = 3.5.",
      },
    },
    examples: [
      {
        blocks: show({
          type: "math_arithmetic",
          fields: { OP: "MULTIPLY" },
          inputs: {
            A: plug({
              type: "math_arithmetic",
              fields: { OP: "MINUS" },
              inputs: { A: shadowNumber(5), B: shadowNumber(1) },
            }),
            B: plug({
              type: "math_arithmetic",
              fields: { OP: "POWER" },
              inputs: { A: shadowNumber(2), B: shadowNumber(3) },
            }),
          },
        }),
        python: "message((5 - 1) * 2 ** 3)\nyield\n",
      },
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
    order: 40,
    builtin: true,
    // Blockly writes math.fabs(x), which turns whole numbers into 3.0; abs() keeps them whole
    generator: (block, g) =>
      block.getFieldValue("OP") === "ABS"
        ? [`abs(${g.value(block, "NUM")})`, g.Order.FUNCTION_CALL]
        : g.builtin(),
    toolbox: { fields: { OP: "ABS" }, inputs: { NUM: shadowNumber(-5) } },
    docs: {
      ru: { description: "Модуль числа (без минуса) и другие функции: корень, степень десяти…" },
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
