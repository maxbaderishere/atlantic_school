import { describe, expect, it } from "vitest";

import { needText } from "../../../src/core/lessons/need-text.ts";
import type { Missing, Need } from "../../../src/core/lessons/needs.ts";

const AT = [[0, 0, 0]];
const missing = (need: Need, found: number, count: number, max?: number): Missing => ({
  need,
  found,
  count,
  ...(max === undefined ? {} : { max }),
});
const sent = (command: string, found = 0, count = 1): Missing => missing({ sent: { command } }, found, count);

describe("needText", () => {
  it.each<[string, Missing, string, string]>([
    [
      "a block in its places",
      missing({ blocks: { block: "stone", in: AT } }, 1, 2),
      "Блок «камень» стоит не на всех нужных местах: 1 из 2. Проверь координаты. Считаются только блоки этого запуска.",
      "O bloco «pedra» não está em todos os lugares certos: 1 de 2. Confira as coordenadas. Só contam os blocos desta execução.",
    ],
    [
      "air in its places",
      missing({ blocks: { block: "air", in: AT } }, 1, 2),
      "Освободи нужные клетки командой с воздухом: сделано 1 из 2.",
      "Esvazie os lugares certos com um comando de ar: feito 1 de 2.",
    ],
    [
      "any block in its places",
      missing({ blocks: { in: AT } }, 1, 2),
      "Блоков на нужных местах: 1 из 2. Проверь координаты. Считаются только блоки этого запуска.",
      "Blocos nos lugares certos: 1 de 2. Confira as coordenadas. Só contam os blocos desta execução.",
    ],
    [
      "a block anywhere",
      missing({ blocks: { block: ["glass", "unknown_block"] } }, 1, 3),
      "Поставь «стекло или unknown_block»: нужно хотя бы 3, сейчас 1.",
      "Coloque «vidro ou unknown_block»: precisa de pelo menos 3, agora há 1.",
    ],
    [
      "any block anywhere",
      missing({ blocks: {} }, 1, 3),
      "Поставь блоки: нужно хотя бы 3, сейчас 1.",
      "Coloque blocos: precisa de pelo menos 3, agora há 1.",
    ],
    [
      "an exact number of a block",
      missing({ blocks: { block: "stone", count: 3, max: 3 } }, 1, 3, 3),
      "Поставь «камень»: нужно 3, сейчас 1.",
      "Coloque «pedra»: precisa de 3, agora há 1.",
    ],
    [
      "an exact number of any block",
      missing({ blocks: { count: 3, max: 3 } }, 1, 3, 3),
      "Поставь блоки: нужно 3, сейчас 1.",
      "Coloque blocos: precisa de 3, agora há 1.",
    ],
    [
      "too many of a block",
      missing({ blocks: { block: "stone", max: 2 } }, 5, 1, 2),
      "«камень» слишком много: 5, а нужно не больше 2.",
      "«pedra» demais: há 5, e o máximo é 2.",
    ],
    [
      "too many of any block",
      missing({ blocks: { max: 2 } }, 5, 1, 2),
      "Блоков слишком много: 5, а нужно не больше 2.",
      "Blocos demais: há 5, e o máximo é 2.",
    ],
    [
      "blocks where there should be none",
      missing({ blocks: { block: "torch", in: AT, count: 0, max: 0 } }, 1, 0, 0),
      "Часть блоков стоит там, где их быть не должно. Сверь координаты с заданием.",
      "Alguns blocos estão onde não deveriam. Confira as coordenadas da tarefa.",
    ],
    [
      "too few placings",
      missing({ put: { block: "glowstone" } }, 1, 3),
      "«светокамень» нужно поставить хотя бы столько раз: 3. Сейчас: 1.",
      "«pedra luminosa» precisa ser colocado pelo menos este número de vezes: 3. Agora: 1.",
    ],
    [
      "an exact number of placings",
      missing({ put: { block: "glowstone", count: 3, max: 3 } }, 1, 3, 3),
      "«светокамень» нужно поставить столько раз: 3. Сейчас: 1.",
      "«pedra luminosa» precisa ser colocado este número de vezes: 3. Agora: 1.",
    ],
    [
      "an empty chat",
      missing({ chat: {} }, 0, 1),
      "Программа пока ничего не написала в чат.",
      "O programa ainda não escreveu nada no chat.",
    ],
    [
      "too few messages",
      missing({ chat: { count: 3 } }, 1, 3),
      "Сообщений в чате: 1 из 3.",
      "Mensagens no chat: 1 de 3.",
    ],
    [
      "too many messages",
      missing({ chat: { max: 1 } }, 2, 1, 1),
      "Сообщений в чате слишком много: 2, а нужно не больше 1.",
      "Mensagens demais no chat: 2, e o máximo é 1.",
    ],
    [
      "messages without the asked text",
      missing({ chat: { contains: ["5"] } }, 1, 1),
      "В чате нет того, что просит задание. Сверь текст и порядок сообщений.",
      "O chat não tem o que a tarefa pede. Confira o texto e a ordem das mensagens.",
    ],
    [
      "a command several times",
      sent("world.entity_move_to", 1, 2),
      "Отправь существо туда, куда просит задание. (1 из 2)",
      "Mande a criatura para onde a tarefa pede. (1 de 2)",
    ],
  ])("%s", (_name, given, ru, pt) => {
    expect(needText(given, "ru")).toBe(ru);
    expect(needText(given, "pt-br")).toBe(pt);
  });

  it.each<[string, string, string]>([
    [
      "world.get_block",
      "Программа ещё не проверяет, какой блок стоит в мире.",
      "O programa ainda não verifica qual bloco está no mundo.",
    ],
    ["world.place_many", "Построй это одной командой place_many.", "Construa com um só comando place_many."],
    [
      "world.play_sound",
      "Программа ещё не играет нужные звуки.",
      "O programa ainda não toca os sons certos.",
    ],
    [
      "player.play_sound",
      "Программа ещё не играет нужные звуки.",
      "O programa ainda não toca os sons certos.",
    ],
    ["world.spawn_particle", "Добавь частицы.", "Adicione partículas."],
    ["world.spawn_entity", "Существо ещё не появляется.", "A criatura ainda não aparece."],
    ["world.entity_set_name", "Дай существу имя.", "Dê um nome à criatura."],
    ["world.entity_glow", "Сделай так, чтобы существо светилось.", "Faça a criatura brilhar."],
    [
      "world.entity_move_to",
      "Отправь существо туда, куда просит задание.",
      "Mande a criatura para onde a tarefa pede.",
    ],
    ["world.entity_remove", "В конце убери существо.", "No fim, remova a criatura."],
    [
      "player.position",
      "Программа ещё не узнаёт, где ты стоишь.",
      "O programa ainda não descobre onde você está.",
    ],
    [
      "player.get_xp",
      "Программа ещё не узнаёт твой уровень опыта.",
      "O programa ainda não descobre o seu nível de experiência.",
    ],
    [
      "player.get_inventory",
      "Программа ещё не смотрит в инвентарь.",
      "O programa ainda não olha o inventário.",
    ],
    ["player.set_time", "Программа ещё не меняет время суток.", "O programa ainda não muda a hora do dia."],
    ["player.clear_inventory", "Забери плату из инвентаря.", "Tire o pagamento do inventário."],
    ["player.give", "Выдай покупку игроку.", "Entregue a compra ao jogador."],
  ])("sent %s", (command, ru, pt) => {
    expect(needText(sent(command), "ru")).toBe(ru);
    expect(needText(sent(command), "pt-br")).toBe(pt);
  });

  it("prefers the requirement's own text", () => {
    const need: Need = { chat: {}, text: { ru: "Напиши.", "pt-br": "Escreva." } };
    expect(needText(missing(need, 0, 1), "pt-br")).toBe("Escreva.");
  });
});
