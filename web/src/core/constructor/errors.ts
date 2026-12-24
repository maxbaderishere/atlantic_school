// Errors explained for children, and the block they came from.
//
// The worker sends the details of the exception (protocol.ts, ErrorDetails): its type, message,
// the code and argument of an mc error (mc.errors), the line of main.py. locateError() finds the block of that line
// (and the input of the argument); explainError() picks the first explanation that matches.
// A new kind of error is one more entry in EXPLANATIONS, with a text in every language.
//
// Texts may use {arg} (the argument, named as in the block's docs), {name} (a variable),
// {message} and {type} (of the exception).

import type { ErrorCode } from "../../api/types.ts";
import type { ErrorDetails } from "../protocol.ts";
import type { Locale } from "../shared/locale.ts";
import { fillIn } from "../shared/ui-text.ts";
import type { Program } from "./program.ts";

export interface Explanation {
  /** For tests and docs. */
  id: string;
  when: (details: ErrorDetails) => boolean;
  text: Record<Locale, string>;
}

const byCode = (code: ErrorCode) => (details: ErrorDetails) => details.code === code;
const byType = (type: string) => (details: ErrorDetails) => details.type === type;

/** The first match wins: specific ones first. */
export const EXPLANATIONS: readonly Explanation[] = Object.freeze([
  {
    id: "missing_event",
    when: byType("MissingEventError"),
    text: {
      ru: "Координаты и тип блока события доступны внутри сценария действия игрока.",
      "pt-br": "Use as coordenadas e o tipo de bloco dentro de um evento do jogador.",
    },
  },
  {
    id: "invalid_interval",
    when: byType("InvalidIntervalError"),
    text: {
      ru: "Для таймера укажи число секунд больше нуля.",
      "pt-br": "Use um intervalo maior que zero para o temporizador.",
    },
  },
  {
    id: "not_a_number",
    when: byCode("not_a_number"),
    text: {
      ru: "Здесь ({arg}) нужно число, а пришло что-то другое. Наверное, в переменной лежит текст.",
      "pt-br": "Aqui ({arg}) precisa de um número, mas veio outra coisa. Talvez a variável tenha um texto.",
    },
  },
  {
    id: "not_a_text",
    when: byCode("not_a_text"),
    text: {
      ru: "Здесь ({arg}) нужен тип блока, например «камень», а пришло число.",
      "pt-br": "Aqui ({arg}) precisa de um tipo de bloco, como «pedra», mas veio um número.",
    },
  },
  {
    id: "unknown_block",
    when: byCode("unknown_block"),
    text: {
      ru: "Minecraft не знает такой блок. Проверь id в блоке «блок по id»: латинские буквы и _, например red_bed.",
      "pt-br":
        "O Minecraft não conhece esse bloco. Confira o id em «bloco por id»: letras e _, por exemplo red_bed.",
    },
  },
  {
    id: "unknown_entity",
    when: byCode("unknown_entity"),
    text: {
      ru: "Minecraft не знает такое существо или его нельзя создать. Проверь id, например pig.",
      "pt-br":
        "O Minecraft não conhece essa criatura ou ela não pode ser criada. Confira o id, por exemplo pig.",
    },
  },
  {
    id: "unknown_item",
    when: byCode("unknown_item"),
    text: {
      ru: "Minecraft не знает такой предмет, или его нельзя взять в руки, как воду. Проверь id в блоке «предмет по id», например spyglass.",
      "pt-br":
        "O Minecraft não conhece esse item, ou não dá para segurá-lo, como a água. Confira o id em «item por id», por exemplo spyglass.",
    },
  },
  {
    id: "forbidden_item",
    when: byCode("forbidden_item"),
    text: {
      ru: "Этот предмет нельзя получить кодом: командные блоки, порталы и яйца призыва запрещены. Выбери другой.",
      "pt-br":
        "Esse item não pode ser obtido por código: blocos de comando, portais e ovos de geração são proibidos. Escolha outro.",
    },
  },
  {
    id: "unknown_particle",
    when: byCode("unknown_particle"),
    text: {
      ru: "Minecraft не знает такие частицы, или им нужен цвет. Выбери частицы из списка, например «сердечки».",
      "pt-br":
        "O Minecraft não conhece essas partículas, ou elas precisam de cor. Escolha da lista, por exemplo «corações».",
    },
  },
  {
    id: "unknown_sound",
    when: byCode("unknown_sound"),
    text: {
      ru: "Minecraft не знает такой звук. Выбери звук из списка, например «мяу».",
      "pt-br": "O Minecraft não conhece esse som. Escolha um som da lista, por exemplo «miau».",
    },
  },
  {
    id: "unknown_effect",
    when: byCode("unknown_effect"),
    text: {
      ru: "Minecraft не знает такой эффект. Выбери эффект из списка, например «скорость».",
      "pt-br": "O Minecraft não conhece esse efeito. Escolha um efeito da lista, por exemplo «velocidade».",
    },
  },
  {
    id: "forbidden_effect",
    when: byCode("forbidden_effect"),
    text: {
      ru: "Этот эффект нельзя наложить кодом: знамения запускают рейды для всех вокруг. Выбери другой.",
      "pt-br":
        "Esse efeito não pode ser dado por código: os presságios começam invasões para todos por perto. Escolha outro.",
    },
  },
  {
    id: "not_your_entity",
    when: byCode("not_your_entity"),
    text: {
      ru: "Это существо создал не ты: управлять можно только теми, кого создала твоя программа.",
      "pt-br": "Essa criatura não foi criada por você: só dá para controlar as que o seu programa criou.",
    },
  },
  {
    id: "entity_gone",
    when: byCode("entity_gone"),
    text: {
      ru: "Существа больше нет: оно погибло, исчезло или ушло слишком далеко. Создай новое.",
      "pt-br": "A criatura não existe mais: ela morreu, sumiu ou foi longe demais. Crie uma nova.",
    },
  },
  {
    id: "no_path",
    when: byCode("no_path"),
    text: {
      ru: "Существу туда не пройти: дорогу закрывают стены, вода или обрыв, или обходить слишком далеко. Выбери другое место.",
      "pt-br":
        "A criatura não consegue chegar lá: paredes, água ou um buraco bloqueiam o caminho, ou a volta é longa demais. Escolha outro lugar.",
    },
  },
  {
    id: "too_far",
    when: byCode("too_far"),
    text: {
      ru: "Слишком далеко: за один раз существо уходит недалеко, обычно на 16 блоков. Веди его по шагам, через точки поближе.",
      "pt-br":
        "Longe demais: de uma vez a criatura anda pouco, normalmente 16 blocos. Leve-a por etapas, passando por pontos mais perto.",
    },
  },
  {
    id: "target_blocked",
    when: byCode("target_blocked"),
    text: {
      ru: "В этой точке стоит блок, внутри блока стоять нельзя. Поставь y на один больше, над блоком.",
      "pt-br":
        "Nesse ponto há um bloco, e ninguém fica dentro de um bloco. Aumente o y em um, para ficar em cima dele.",
    },
  },
  {
    id: "target_in_air",
    when: byCode("target_in_air"),
    text: {
      ru: "Эта точка в воздухе: там не на что встать. Выбери y прямо над землёй.",
      "pt-br": "Esse ponto está no ar: não há onde pisar. Escolha um y logo acima do chão.",
    },
  },
  {
    id: "cannot_walk",
    when: byCode("cannot_walk"),
    text: {
      ru: "Это существо не умеет ходить. Его можно только телепортировать.",
      "pt-br": "Essa criatura não sabe andar. Ela só pode ser teletransportada.",
    },
  },
  {
    id: "entity_frozen",
    when: byCode("entity_frozen"),
    text: {
      ru: "Существо заморожено и не может идти. Сначала разморозь его.",
      "pt-br": "A criatura está congelada e não pode andar. Primeiro descongele.",
    },
  },
  {
    id: "entity_stuck",
    when: byCode("entity_stuck"),
    text: {
      ru: "Существо застряло по дороге: что-то мешает пройти, блок или другое существо. Убери преграду или выбери другой путь.",
      "pt-br":
        "A criatura ficou presa no caminho: algo atrapalha, um bloco ou outra criatura. Tire o obstáculo ou escolha outro caminho.",
    },
  },
  {
    id: "out_of_world",
    when: byCode("out_of_world"),
    text: {
      ru: "Слишком высоко или слишком низко: на плоту y можно от −129 до 254, а 0 — сразу над травой.",
      "pt-br": "Alto ou baixo demais: no terreno o y pode ir de −129 a 254, e 0 fica logo acima da grama.",
    },
  },
  {
    id: "too_many_blocks",
    when: byCode("too_many_blocks"),
    text: {
      ru: "Слишком большая область. Сделай «заполнить» поменьше или раздели её на части.",
      "pt-br": "Área grande demais. Faça um «preencher» menor ou divida em partes.",
    },
  },
  {
    id: "out_of_workspace",
    when: byCode("out_of_workspace"),
    text: {
      ru: "Это место за границей твоей зоны: строить можно только у себя.",
      "pt-br": "Esse lugar está fora da sua área: só dá para construir na sua.",
    },
  },
  {
    id: "player_not_found",
    when: byCode("player_not_found"),
    text: {
      ru: "Твоего игрока нет в Minecraft. Зайди в игру под своим ником и запусти программу снова.",
      "pt-br": "Seu jogador não está no Minecraft. Entre no jogo com o seu nick e execute de novo.",
    },
  },
  {
    id: "queue_full",
    when: byCode("queue_full"),
    text: {
      ru: "Слишком много команд подряд. Добавь в цикл блок «ждать».",
      "pt-br": "Comandos demais seguidos. Coloque um bloco «esperar» no laço.",
    },
  },
  {
    id: "forbidden_module",
    when: byCode("forbidden_module"),
    text: {
      ru: "Модуль {arg} в этой IDE закрыт. Для заданий хватит mc и обычных модулей, например random и math.",
      "pt-br":
        "O módulo {arg} é bloqueado nesta IDE. Para as tarefas bastam o mc e módulos comuns, como random e math.",
    },
  },
  {
    id: "signed_out",
    when: byCode("signed_out"),
    text: {
      ru: "Ты вышел из аккаунта. Обнови страницу, войди и запусти снова.",
      "pt-br": "Você saiu da conta. Recarregue a página, entre e execute de novo.",
    },
  },
  {
    id: "unavailable",
    when: byCode("unavailable"),
    text: {
      ru: "Сервер Minecraft сейчас недоступен. Попробуй ещё раз или позови учителя.",
      "pt-br": "O servidor do Minecraft não está disponível. Tente de novo ou chame o professor.",
    },
  },
  {
    id: "no_plot",
    when: byCode("no_plot"),
    text: {
      ru: "У тебя ещё нет своего плота. Зайди на сервер Minecraft — плот появится, и программа заработает.",
      "pt-br":
        "Você ainda não tem um terreno. Entre no servidor de Minecraft — o terreno aparece e o programa vai funcionar.",
    },
  },
  {
    id: "invalid_argument",
    when: byCode("invalid_argument"),
    text: {
      ru: "Сервер не принял значение ({arg}). Проверь, что в блоке написано.",
      "pt-br": "O servidor não aceitou o valor ({arg}). Confira o que está escrito no bloco.",
    },
  },
  {
    id: "variable_without_value",
    when: byType("NameError"),
    text: {
      ru: "В переменной «{name}» ещё ничего нет. Сначала положи в неё значение блоком из «Переменных».",
      "pt-br":
        "A variável «{name}» ainda está vazia. Primeiro guarde um valor nela com um bloco de «Variáveis».",
    },
  },
  {
    id: "division_by_zero",
    when: byType("ZeroDivisionError"),
    text: {
      ru: "Делить на ноль нельзя. Проверь, что делитель не равен 0.",
      "pt-br": "Não dá para dividir por zero. Confira se o divisor não é 0.",
    },
  },
  {
    id: "list_not_a_list",
    when: (details) => details.type === "TypeError" && details.message.startsWith("this is not a list"),
    text: {
      ru: "Здесь нужен список, а пришло что-то другое. Наверное, в переменной лежит не список.",
      "pt-br": "Aqui precisa de uma lista, mas veio outra coisa. Talvez a variável não tenha uma lista.",
    },
  },
  {
    id: "list_no_number",
    when: byType("IndexError"),
    text: {
      ru: "В списке нет элемента с таким номером. Номера идут от 1 до длины списка.",
      "pt-br": "A lista não tem item com esse número. Os números vão de 1 até o tamanho da lista.",
    },
  },
  {
    id: "list_no_value",
    when: (details) => details.type === "ValueError" && details.message.startsWith("the list has no item "),
    text: {
      ru: "В списке нет такого элемента, удалять нечего.",
      "pt-br": "A lista não tem esse item, não há o que remover.",
    },
  },
  {
    id: "number_and_text",
    when: byType("TypeError"),
    text: {
      ru: "Здесь смешаны число и текст. Считать и сравнивать по размеру можно только числа.",
      "pt-br": "Aqui estão misturados número e texto. Só dá para calcular e comparar tamanho com números.",
    },
  },
  {
    id: "number_too_big",
    when: byType("OverflowError"),
    text: {
      ru: "Число получилось слишком большим.",
      "pt-br": "O número ficou grande demais.",
    },
  },
  {
    id: "endless_calls",
    when: byType("RecursionError"),
    text: {
      ru: "Функция вызывает сама себя без конца.",
      "pt-br": "A função chama a si mesma sem parar.",
    },
  },
]);

/** When nothing matches. */
export const FALLBACK: Readonly<Record<Locale, string>> = Object.freeze({
  ru: "Программа остановилась с ошибкой ({type}).",
  "pt-br": "O programa parou com um erro ({type}).",
});

/**
 * The text for the student.
 * @param context arg: how the block's docs name the argument.
 */
export function explainError(
  details: ErrorDetails,
  locale: Locale,
  context: { arg?: string | null } = {},
): string {
  const explanation = EXPLANATIONS.find((entry) => entry.when(details));
  const template = explanation ? explanation.text[locale] : FALLBACK[locale];
  return fillIn(template, {
    arg: context.arg ?? details.field ?? "?",
    name: details.name ?? "?",
    message: details.message,
    type: details.type,
  });
}

/**
 * Where in the program the error happened.
 * The argument name of an mc error (field) is the block's input name in upper case ("x" -> "X"):
 * blocks name their inputs after the arguments of the `mc` function they call.
 * @param program The program that ran.
 */
export function locateError(
  program: Program,
  details: ErrorDetails,
): { blockId: string | null; input: string | null } {
  const blockId = details.line ? (program.blockIds[details.line - 1] ?? null) : null;
  return { blockId, input: details.field ? details.field.toUpperCase() : null };
}
