// The Python IDE explains a failed run with the explanations of McConstructor (core/constructor/errors.ts);
// where those speak of blocks, the Python wording below replaces them by the same id.

import type { ErrorCode } from "../../api/types.ts";
import { EXPLANATIONS, FALLBACK, type Explanation } from "../../core/constructor/errors.ts";
import type { ErrorDetails } from "../../core/protocol.ts";
import type { Locale } from "../../core/shared/locale.ts";
import { fillIn } from "../../core/shared/ui-text.ts";

const byCode = (code: ErrorCode) => (details: ErrorDetails) => details.code === code;
const byType = (type: string) => (details: ErrorDetails) => details.type === type;

const OPERAND_MESSAGE =
  /unsupported operand type|not supported between instances|can only concatenate|can't multiply sequence/;

/** The first match wins. */
export const PYTHON_EXPLANATIONS: readonly Explanation[] = Object.freeze([
  {
    id: "not_a_text",
    when: byCode("not_a_text"),
    text: {
      ru: 'Здесь ({arg}) нужен текст в кавычках, например "stone", а пришло что-то другое.',
      "pt-br": 'Aqui ({arg}) precisa de um texto entre aspas, como "stone", mas veio outra coisa.',
    },
  },
  {
    id: "unknown_block",
    when: byCode("unknown_block"),
    text: {
      ru: 'Minecraft не знает такой блок. Проверь id: латинские буквы и _, например "red_bed".',
      "pt-br": 'O Minecraft não conhece esse bloco. Confira o id: letras e _, por exemplo "red_bed".',
    },
  },
  {
    id: "unknown_item",
    when: byCode("unknown_item"),
    text: {
      ru: 'Minecraft не знает такой предмет, или его нельзя взять в руки, как воду. Проверь id, например "spyglass".',
      "pt-br":
        'O Minecraft não conhece esse item, ou não dá para segurá-lo, como a água. Confira o id, por exemplo "spyglass".',
    },
  },
  {
    id: "unknown_particle",
    when: byCode("unknown_particle"),
    text: {
      ru: 'Minecraft не знает такие частицы, или им нужен цвет. Проверь id, например "heart".',
      "pt-br":
        'O Minecraft não conhece essas partículas, ou elas precisam de cor. Confira o id, por exemplo "heart".',
    },
  },
  {
    id: "unknown_sound",
    when: byCode("unknown_sound"),
    text: {
      ru: 'Minecraft не знает такой звук. Проверь id, например "entity.cat.ambient".',
      "pt-br": 'O Minecraft não conhece esse som. Confira o id, por exemplo "entity.cat.ambient".',
    },
  },
  {
    id: "unknown_effect",
    when: byCode("unknown_effect"),
    text: {
      ru: 'Minecraft не знает такой эффект. Проверь id, например "speed".',
      "pt-br": 'O Minecraft não conhece esse efeito. Confira o id, por exemplo "speed".',
    },
  },
  {
    id: "too_many_blocks",
    when: byCode("too_many_blocks"),
    text: {
      ru: "Слишком большая область. Сделай mc.world.fill поменьше или раздели её на части.",
      "pt-br": "Área grande demais. Faça um mc.world.fill menor ou divida em partes.",
    },
  },
  {
    id: "queue_full",
    when: byCode("queue_full"),
    text: {
      ru: "Слишком много команд подряд. Добавь в цикл mc.wait(1).",
      "pt-br": "Comandos demais seguidos. Coloque mc.wait(1) no laço.",
    },
  },
  {
    id: "invalid_argument",
    when: byCode("invalid_argument"),
    text: {
      ru: "Сервер не принял значение ({arg}). Проверь, что ты передаёшь в функцию.",
      "pt-br": "O servidor não aceitou o valor ({arg}). Confira o que você passa para a função.",
    },
  },
  {
    id: "variable_without_value",
    when: byType("NameError"),
    text: {
      ru: "Python не знает имя «{name}». Проверь, нет ли опечатки и дал ли ты ему значение раньше.",
      "pt-br":
        "O Python não conhece o nome «{name}». Confira se não há erro de digitação e se você deu um valor a ele antes.",
    },
  },
  {
    id: "list_no_number",
    when: byType("IndexError"),
    text: {
      ru: "В списке нет элемента с таким номером. В Python номера идут с 0, последний — на 1 меньше длины списка.",
      "pt-br":
        "A lista não tem item com esse número. Em Python os números começam em 0, e o último é o tamanho da lista menos 1.",
    },
  },
  // In McConstructor every TypeError mixes a number and a text; in Python it is also a call with
  // missing or extra arguments, which this text would explain wrong.
  {
    id: "number_and_text",
    when: (details) => details.type === "TypeError" && OPERAND_MESSAGE.test(details.message),
    text: {
      ru: "Здесь смешаны число и текст. Считать и сравнивать по размеру можно только числа.",
      "pt-br": "Aqui estão misturados número e texto. Só dá para calcular e comparar tamanho com números.",
    },
  },
]);

const PYTHON_IDS: ReadonlySet<string> = new Set(PYTHON_EXPLANATIONS.map((entry) => entry.id));

/**
 * The text for the student: the Python wording, else the explanation of McConstructor, else the fallback.
 * @param details The details of the exception from the worker.
 * @param locale The language of the student.
 */
export function explainPythonError(details: ErrorDetails, locale: Locale): string {
  const explanation =
    PYTHON_EXPLANATIONS.find((entry) => entry.when(details)) ??
    EXPLANATIONS.find((entry) => !PYTHON_IDS.has(entry.id) && entry.when(details));
  const template = explanation ? explanation.text[locale] : FALLBACK[locale];
  return fillIn(template, {
    arg: details.field ?? "?",
    name: details.name ?? "?",
    message: details.message,
    type: details.type,
  });
}
