// What the student reads about the first requirement that is not met, in both languages.
// docs/PLAN_school_account_tasks.md, group H.
import type { Locale } from "../shared/locale.ts";
import { MATERIALS } from "../shared/materials.ts";
import { fillIn } from "../shared/ui-text.ts";
import type { Missing, Variants } from "./needs.ts";

const RU = {
  or: " или ",
  blockIn:
    "Блок «{block}» стоит не на всех нужных местах: {found} из {count}. Проверь координаты. Считаются только блоки этого запуска.",
  airIn: "Освободи нужные клетки командой с воздухом: сделано {found} из {count}.",
  anyIn:
    "Блоков на нужных местах: {found} из {count}. Проверь координаты. Считаются только блоки этого запуска.",
  block: "Поставь «{block}»: нужно {count}, сейчас {found}.",
  blockMin: "Поставь «{block}»: нужно хотя бы {count}, сейчас {found}.",
  any: "Поставь блоки: нужно {count}, сейчас {found}.",
  anyMin: "Поставь блоки: нужно хотя бы {count}, сейчас {found}.",
  blockOver: "«{block}» слишком много: {found}, а нужно не больше {max}.",
  anyOver: "Блоков слишком много: {found}, а нужно не больше {max}.",
  overIn: "Часть блоков стоит там, где их быть не должно. Сверь координаты с заданием.",
  put: "«{block}» нужно поставить столько раз: {count}. Сейчас: {found}.",
  putMin: "«{block}» нужно поставить хотя бы столько раз: {count}. Сейчас: {found}.",
  chatEmpty: "Программа пока ничего не написала в чат.",
  chatFew: "Сообщений в чате: {found} из {count}.",
  chatOver: "Сообщений в чате слишком много: {found}, а нужно не больше {max}.",
  chatText: "В чате нет того, что просит задание. Сверь текст и порядок сообщений.",
  times: " ({found} из {count})",
};

type Texts = typeof RU;

const TEXTS: Readonly<Record<Locale, Texts>> = {
  ru: RU,
  "pt-br": {
    or: " ou ",
    blockIn:
      "O bloco «{block}» não está em todos os lugares certos: {found} de {count}. Confira as coordenadas. Só contam os blocos desta execução.",
    airIn: "Esvazie os lugares certos com um comando de ar: feito {found} de {count}.",
    anyIn:
      "Blocos nos lugares certos: {found} de {count}. Confira as coordenadas. Só contam os blocos desta execução.",
    block: "Coloque «{block}»: precisa de {count}, agora há {found}.",
    blockMin: "Coloque «{block}»: precisa de pelo menos {count}, agora há {found}.",
    any: "Coloque blocos: precisa de {count}, agora há {found}.",
    anyMin: "Coloque blocos: precisa de pelo menos {count}, agora há {found}.",
    blockOver: "«{block}» demais: há {found}, e o máximo é {max}.",
    anyOver: "Blocos demais: há {found}, e o máximo é {max}.",
    overIn: "Alguns blocos estão onde não deveriam. Confira as coordenadas da tarefa.",
    put: "«{block}» precisa ser colocado este número de vezes: {count}. Agora: {found}.",
    putMin: "«{block}» precisa ser colocado pelo menos este número de vezes: {count}. Agora: {found}.",
    chatEmpty: "O programa ainda não escreveu nada no chat.",
    chatFew: "Mensagens no chat: {found} de {count}.",
    chatOver: "Mensagens demais no chat: {found}, e o máximo é {max}.",
    chatText: "O chat não tem o que a tarefa pede. Confira o texto e a ordem das mensagens.",
    times: " ({found} de {count})",
  },
};

const SOUND = {
  ru: "Программа ещё не играет нужные звуки.",
  "pt-br": "O programa ainda não toca os sons certos.",
};

/** A phrase per command of `sent`. */
const SENT: Readonly<Record<string, Readonly<Record<Locale, string>>>> = {
  "world.get_block": {
    ru: "Программа ещё не проверяет, какой блок стоит в мире.",
    "pt-br": "O programa ainda não verifica qual bloco está no mundo.",
  },
  "world.place_many": {
    ru: "Построй это одной командой place_many.",
    "pt-br": "Construa com um só comando place_many.",
  },
  "world.play_sound": SOUND,
  "player.play_sound": SOUND,
  "world.spawn_particle": { ru: "Добавь частицы.", "pt-br": "Adicione partículas." },
  "world.spawn_entity": { ru: "Существо ещё не появляется.", "pt-br": "A criatura ainda não aparece." },
  "world.entity_set_name": { ru: "Дай существу имя.", "pt-br": "Dê um nome à criatura." },
  "world.entity_glow": { ru: "Сделай так, чтобы существо светилось.", "pt-br": "Faça a criatura brilhar." },
  "world.entity_move_to": {
    ru: "Отправь существо туда, куда просит задание.",
    "pt-br": "Mande a criatura para onde a tarefa pede.",
  },
  "world.entity_remove": { ru: "В конце убери существо.", "pt-br": "No fim, remova a criatura." },
  "player.position": {
    ru: "Программа ещё не узнаёт, где ты стоишь.",
    "pt-br": "O programa ainda não descobre onde você está.",
  },
  "player.get_xp": {
    ru: "Программа ещё не узнаёт твой уровень опыта.",
    "pt-br": "O programa ainda não descobre o seu nível de experiência.",
  },
  "player.get_inventory": {
    ru: "Программа ещё не смотрит в инвентарь.",
    "pt-br": "O programa ainda não olha o inventário.",
  },
  "player.set_time": {
    ru: "Программа ещё не меняет время суток.",
    "pt-br": "O programa ainda não muda a hora do dia.",
  },
  "player.clear_inventory": { ru: "Забери плату из инвентаря.", "pt-br": "Tire o pagamento do inventário." },
  "player.give": { ru: "Выдай покупку игроку.", "pt-br": "Entregue a compra ao jogador." },
};

function list(value: Variants): readonly string[] {
  return typeof value === "string" ? [value] : value;
}

/** Whether every command has a ready phrase; the first one's is shown for several. */
export function hasSentPhrase(command: Variants): boolean {
  return list(command).every((name) => Object.hasOwn(SENT, name));
}

/** The names of the materials in the language; an unknown block keeps its id. */
function blockName(block: Variants, locale: Locale): string {
  return list(block)
    .map((id) => MATERIALS.find((material) => material.id === id)?.name[locale] ?? id)
    .join(TEXTS[locale].or);
}

/** The requirement's own text, or the ready one for what is missing. */
export function needText({ need, found, count, max }: Missing, locale: Locale): string {
  if (need.text !== undefined) return need.text[locale];
  const texts = TEXTS[locale];
  const over = max !== undefined && found > max;
  const fill = (template: string, block: Variants = []): string =>
    fillIn(template, { block: blockName(block, locale), found, count, max: max ?? "" });

  if ("blocks" in need) {
    const { block, in: areas } = need.blocks;
    if (over) {
      if (areas !== undefined) return texts.overIn;
      return block === undefined ? fill(texts.anyOver) : fill(texts.blockOver, block);
    }
    // Without an equal `max` the count is only the least that passes.
    const exact = max === count;
    if (block === undefined) {
      if (areas !== undefined) return fill(texts.anyIn);
      return fill(exact ? texts.any : texts.anyMin);
    }
    if (areas === undefined) return fill(exact ? texts.block : texts.blockMin, block);
    const isAir = list(block).every((id) => id === "air");
    return fill(isAir ? texts.airIn : texts.blockIn, block);
  }
  if ("put" in need) {
    if (over) return fill(texts.blockOver, need.put.block);
    return fill(max === count ? texts.put : texts.putMin, need.put.block);
  }
  if ("chat" in need) {
    if (over) return fill(texts.chatOver);
    if (found >= count) return texts.chatText;
    return fill(found === 0 ? texts.chatEmpty : texts.chatFew);
  }
  const phrase = SENT[list(need.sent.command)[0]!]![locale];
  return count > 1 ? phrase + fill(texts.times) : phrase;
}
