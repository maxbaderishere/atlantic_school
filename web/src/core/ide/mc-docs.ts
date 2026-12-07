// Texts of the Python IDE's hints, per language: what the mc functions, the common builtins and
// the snippets do. Signatures come from mc-api.ts (generated from pylib/atlantic_school); a test checks that
// every name and argument there has a text here in every language.

import type { Locale } from "../shared/locale.ts";

export interface NameDoc {
  /** One or two short sentences for a child. */
  summary: string;
  /** Argument -> what it is. */
  params?: Record<string, string>;
  /** Attribute or method of a class -> what it is. */
  members?: Record<string, string>;
}

/** Names of the mc module. */
export const MC_DOCS: Readonly<Record<Locale, Record<string, NameDoc>>> = Object.freeze({
  ru: {
    MinecraftError: {
      summary: "Любая ошибка Minecraft. except mc.errors.MinecraftError ловит их все.",
      params: { message: "текст ошибки", code: "код ошибки", field: "аргумент, в котором ошибка" },
      members: {
        code: 'что пошло не так, например "out_of_world" или "not_a_number"',
        field: 'в каком аргументе ошибка, например "x" или "block"',
      },
    },
    WrongTypeError: { summary: "Аргумент не того типа: текст вместо числа или число вместо текста." },
    WrongValueError: {
      summary: "Тип правильный, но значение не подходит: слишком большая коробка, неизвестный режим.",
    },
    UnknownBlockError: { summary: 'Такого блока нет. Проверь название, например "stone", а не "stome".' },
    UnknownEntityError: { summary: 'Такого существа нет. Проверь название, например "pig".' },
    UnknownItemError: {
      summary:
        'Такого предмета нет или его нельзя взять в руки, как воду. Проверь название, например "diamond".',
    },
    UnknownParticleError: {
      summary: 'Таких частиц нет или им нужен цвет или блок, как "dust". Проверь название, например "heart".',
    },
    UnknownSoundError: {
      summary: 'Такого звука нет. Звуки пишутся с точками, например "entity.cat.ambient".',
    },
    UnknownEffectError: { summary: 'Такого эффекта нет. Проверь название, например "speed".' },
    ForbiddenEffectError: {
      summary: "Этот эффект нельзя наложить кодом: знамения запускают рейды и испытания.",
    },
    ForbiddenItemError: {
      summary: "Этот предмет нельзя получить кодом: командные блоки, порталы, яйца призыва.",
    },
    NotYourEntityError: {
      summary: "Это существо не твоё: кодом можно управлять только теми, кого создал твой код.",
    },
    EntityGoneError: { summary: "Существа больше нет: оно погибло, исчезло или слишком далеко от игроков." },
    NoPathError: {
      summary:
        "Существо не может туда пройти. Почему — в code: too_far, target_blocked, target_in_air, no_path, entity_stuck, entity_frozen, cannot_walk.",
    },
    OutOfWorldError: { summary: "Координаты за границей: выше или ниже мира или не на твоём участке." },
    NotFoundError: {
      summary:
        "Мир, игрок или твой плот не найден: опечатка в названии мира, игрок вышел из игры или у тебя ещё нет плота.",
    },
    ServerBusyError: { summary: "Слишком много команд сразу. Добавь mc.wait() в цикл." },
    SignedOutError: { summary: "Вход в IDE закончился: войди снова и запусти программу ещё раз." },
    ServerUnavailableError: { summary: "Сервер Minecraft недоступен или не ответил." },
    Model: { summary: "Основа всех значений модуля mc: Pos, Entity. Проверить: isinstance(x, mc.Model)." },
    Entity: {
      summary: "Существо в мире. Это строка с его UUID: можно напечатать или сравнить.",
      params: { uuid: "UUID существа" },
      members: {
        uuid: "UUID существа, тот же текст, что и само существо",
        position: "Где стоит существо и куда смотрит. Пиши так: x, y, z, yaw, pitch = pig.position()",
        teleport:
          "Переносит существо в точку (x, y, z); смотрит оно туда же, куда смотрело. Пиши так: pig.teleport(x, y, z)",
        set_name:
          "Даёт существу имя, которое всегда видно над ним; None убирает имя. Пиши так: pig.set_name('Хрюша')",
        glow: "Подсвечивает существо, чтобы его было видно; glow(False) выключает. Пиши так: pig.glow()",
        freeze: "Существо стоит на месте; freeze(False) снова отпускает его. Пиши так: pig.freeze()",
        move_to:
          "Отправляет существо идти к точке (x, y, z); с wait=True программа ждёт, пока оно дойдёт. Пиши так: pig.move_to(x, y, z, wait=True)",
        remove: "Убирает существо из мира. Пиши так: pig.remove()",
        is_alive:
          "Говорит, есть ли ещё существо: False, если оно умерло, его убрали или оно далеко. Пиши так: if pig.is_alive():",
      },
    },
    Pos: {
      summary: "Точка в мире: координаты x, y, z и куда смотрит игрок.",
      params: {
        x: "координата x",
        y: "высота y",
        z: "координата z",
        yaw: "поворот влево-вправо в градусах",
        pitch: "наклон вверх-вниз в градусах",
      },
      members: {
        x: "координата x",
        y: "высота y",
        z: "координата z",
        yaw: "поворот влево-вправо в градусах",
        pitch: "наклон вверх-вниз в градусах",
        unpack: "возвращает (x, y, z, yaw, pitch), чтобы разложить по переменным",
      },
    },
    get_player_pos: {
      summary:
        "Где стоит твой игрок и куда смотрит. Пиши так: x, y, z, yaw, pitch = mc.player.get_player_pos()",
    },
    message: {
      summary: "Пишет сообщение в чат. Его видишь только ты.",
      params: { text: "что написать: текст, число или что угодно" },
    },
    teleport: {
      summary: "Переносит твоего игрока в точку (x, y, z).",
      params: { x: "координата x", y: "высота y", z: "координата z" },
    },
    set_time: {
      summary:
        "Меняет время суток только для тебя, у других время не меняется. Небо замирает, пока не вызовешь reset_time().",
      params: {
        time: '"day", "noon", "night", "midnight" или число от 0 до 23999: 6000 — полдень, 18000 — полночь',
      },
    },
    reset_time: { summary: "Возвращает тебе обычное время мира после set_time()." },
    set_weather: {
      summary: "Меняет погоду только для тебя, у других погода не меняется. Грозы только для себя не бывает.",
      params: { weather: '"clear" — ясно или "rain" — дождь (где холодно — снег)' },
    },
    reset_weather: { summary: "Возвращает тебе обычную погоду мира после set_weather()." },
    clear_inventory: {
      summary:
        "Убирает предметы из твоего инвентаря, и броню тоже: всё или только один предмет. Возвращает, сколько убрано.",
      params: { item: 'какой предмет убрать, например "dirt"; без него — всё' },
    },
    get_inventory: {
      summary:
        'Что у тебя в инвентаре, и броня тоже: словарь «предмет → сколько», например {"diamond": 3}. ' +
        'Сколько алмазов: mc.player.get_inventory().get("diamond", 0)',
    },
    get_xp: { summary: "Твой уровень опыта: зелёная цифра над хотбаром, целое число." },
    add_xp: {
      summary:
        "Добавляет тебе уровни опыта, как /xp add. Отрицательное число отнимает, ниже 0 уровень не опустится.",
      params: { levels: "сколько уровней, от -100 до 100" },
    },
    effect: {
      summary: "Накладывает на тебя эффект зелья, как /effect give: скорость, прыгучесть, ночное зрение…",
      params: {
        effect: 'какой эффект, например "speed", "jump_boost" или "night_vision"',
        seconds: "сколько секунд, от 1 до 300",
        level: "уровень от 1 до 5; 1 — как от обычного зелья",
      },
    },
    clear_effects: {
      summary: "Снимает с тебя эффекты зелий: все или только один. Возвращает, сколько снято.",
      params: { effect: 'какой эффект снять, например "levitation"; без него — все' },
    },
    give: {
      summary:
        "Кладёт предметы тебе в инвентарь, что не влезло — падает под ноги. Командные блоки, порталы и яйца призыва нельзя.",
      params: {
        item: 'id предмета, например "diamond" или блок "oak_log"',
        count: "сколько штук, от 1 до 64",
      },
    },
    wait: {
      summary: "Ждёт столько секунд, сколько скажешь. «Стоп» прерывает ожидание.",
      params: { seconds: "сколько секунд ждать, можно дробное: 0.5" },
    },
    play_sound: {
      summary: "Играет звук в точке (x, y, z), как /playsound. Его слышат игроки рядом, до 16 блоков.",
      params: {
        x: "координата x",
        y: "высота y",
        z: "координата z",
        sound: 'какой звук, например "entity.cat.ambient" или "block.note_block.harp"',
        volume: "громкость от 0 до 1",
        pitch: "тон от 0.5 (низко) до 2 (высоко), 1 — как есть",
        world: "название мира; без него — основной мир",
      },
    },
    spawn_particle: {
      summary: "Показывает частицы в точке (x, y, z), как /particle. Их видят все рядом.",
      params: {
        x: "координата x",
        y: "высота y",
        z: "координата z",
        particle: 'какие частицы, например "heart", "flame" или "note"',
        count: "сколько, от 1 до 100",
        spread: "на сколько блоков разлетаются, от 0 до 5",
        world: "название мира; без него — основной мир",
      },
    },
    drop_item: {
      summary:
        "Выбрасывает предметы в точку (x, y, z): они лежат посередине блока, подобрать может любой. Командные блоки, порталы и яйца призыва нельзя.",
      params: {
        x: "координата x",
        y: "высота y",
        z: "координата z",
        item: 'id предмета, например "apple" или блок "torch"',
        count: "сколько штук, от 1 до 64",
        world: "название мира; без него — основной мир",
      },
    },
    fill: {
      summary: "Заполняет блоками коробку между двумя углами. Углы тоже заполняются.",
      params: {
        x1: "x первого угла",
        y1: "y первого угла",
        z1: "z первого угла",
        x2: "x второго угла",
        y2: "y второго угла",
        z2: "z второго угла",
        block: 'какой блок, например "glass"',
        mode: '"hollow" — только стены, внутри пусто; "outline" — только стены; "keep" — только воздух',
        world: "название мира; без него — основной мир",
      },
    },
    get_block: {
      summary: 'Узнаёт, какой блок стоит в точке (x, y, z). Возвращает название, например "grass_block".',
      params: {
        x: "координата x",
        y: "высота y",
        z: "координата z",
        world: "название мира; без него — основной мир",
      },
    },
    place: {
      summary: "Ставит блок в точку (x, y, z). Дробные координаты округляются вниз.",
      params: {
        x: "координата x",
        y: "высота y",
        z: "координата z",
        block: 'какой блок, например "stone" или "oak_planks"',
        mode: '"replace" — заменить; "destroy" — сломать старый блок; "keep" — ставить только в воздух',
        world: "название мира; без него — основной мир",
      },
    },
    place_many: {
      summary:
        "Ставит много блоков за один раз — намного быстрее, чем place в цикле. Сначала проверяет весь список: если хоть один блок неверный, не ставит ничего, а в ошибке будет его номер, например blocks[3].",
      params: {
        blocks: 'список блоков [x, y, z, блок], например [[0, 64, 0, "stone"], [1, 64, 0, "glass"]]',
        mode: '"replace" — заменить; "destroy" — сломать старые блоки; "keep" — ставить только в воздух',
        world: "название мира; без него — основной мир",
      },
    },
    spawn_entity: {
      summary:
        "Создаёт существо в точке (x, y, z): свинью, зомби, лошадь… Возвращает существо (Entity) — строку с его UUID, чтобы потом найти это существо.",
      params: {
        x: "координата x",
        y: "высота y",
        z: "координата z",
        entity: 'какое существо, например "pig"',
        name: "имя над головой; без него — без имени",
        world: "название мира; без него — основной мир",
      },
    },
    entities_near: {
      summary:
        "Находит твои существа рядом с точкой (x, y, z), ближние первыми. Чужих и тех, что создал не твой код, не видно. Пиши так: for pig in mc.entities_near(x, y, z, 10):",
      params: {
        x: "координата x",
        y: "высота y",
        z: "координата z",
        radius: "как далеко искать, в блоках; по умолчанию 16",
        world: "название мира; без него — основной мир",
      },
    },
  },
  "pt-br": {
    MinecraftError: {
      summary: "Qualquer erro do Minecraft. except mc.errors.MinecraftError pega todos.",
      params: { message: "texto do erro", code: "código do erro", field: "argumento com erro" },
      members: {
        code: 'o que deu errado, por exemplo "out_of_world" ou "not_a_number"',
        field: 'qual argumento tem erro, por exemplo "x" ou "block"',
      },
    },
    WrongTypeError: {
      summary: "Argumento do tipo errado: texto em vez de número ou número em vez de texto.",
    },
    WrongValueError: {
      summary: "O tipo está certo, mas o valor não serve: caixa grande demais, modo desconhecido.",
    },
    UnknownBlockError: {
      summary: 'Esse bloco não existe. Confira o nome, por exemplo "stone", e não "stome".',
    },
    UnknownEntityError: { summary: 'Essa criatura não existe. Confira o nome, por exemplo "pig".' },
    UnknownItemError: {
      summary:
        'Esse item não existe ou não dá para segurar, como a água. Confira o nome, por exemplo "diamond".',
    },
    UnknownParticleError: {
      summary:
        'Essas partículas não existem ou precisam de cor ou bloco, como "dust". Confira o nome, por exemplo "heart".',
    },
    UnknownSoundError: {
      summary: 'Esse som não existe. Os sons têm pontos, por exemplo "entity.cat.ambient".',
    },
    UnknownEffectError: { summary: 'Esse efeito não existe. Confira o nome, por exemplo "speed".' },
    ForbiddenEffectError: {
      summary: "Esse efeito não pode ser dado por código: os presságios começam invasões e desafios.",
    },
    ForbiddenItemError: {
      summary: "Esse item não pode ser obtido por código: blocos de comando, portais, ovos de geração.",
    },
    NotYourEntityError: {
      summary: "Essa criatura não é sua: o código só controla as criaturas que ele mesmo criou.",
    },
    EntityGoneError: {
      summary: "A criatura não existe mais: morreu, sumiu ou está longe demais dos jogadores.",
    },
    NoPathError: {
      summary:
        "A criatura não consegue ir até lá. O motivo está em code: too_far, target_blocked, target_in_air, no_path, entity_stuck, entity_frozen, cannot_walk.",
    },
    OutOfWorldError: {
      summary: "Coordenadas fora do limite: acima ou abaixo do mundo, ou fora do seu terreno.",
    },
    NotFoundError: {
      summary:
        "Mundo, jogador ou seu terreno não encontrado: erro no nome do mundo, o jogador saiu do jogo ou você ainda não tem um terreno.",
    },
    ServerBusyError: { summary: "Comandos demais de uma vez. Coloque mc.wait() no laço." },
    SignedOutError: { summary: "A sessão da IDE acabou: entre de novo e rode o programa outra vez." },
    ServerUnavailableError: { summary: "O servidor do Minecraft não está disponível ou não respondeu." },
    Model: {
      summary: "Base de todos os valores do módulo mc: Pos, Entity. Para conferir: isinstance(x, mc.Model).",
    },
    Entity: {
      summary: "Uma criatura do mundo. É um texto com o UUID dela: dá para imprimir ou comparar.",
      params: { uuid: "UUID da criatura" },
      members: {
        uuid: "UUID da criatura, o mesmo texto que a própria criatura",
        position:
          "Onde a criatura está e para onde olha. Escreva assim: x, y, z, yaw, pitch = pig.position()",
        teleport:
          "Leva a criatura para o ponto (x, y, z); ela continua olhando para o mesmo lado. Escreva assim: pig.teleport(x, y, z)",
        set_name:
          "Dá à criatura um nome sempre visível acima dela; None remove o nome. Escreva assim: pig.set_name('Porquinho')",
        glow: "Faz a criatura brilhar para ser fácil de ver; glow(False) desliga. Escreva assim: pig.glow()",
        freeze:
          "A criatura fica parada; freeze(False) deixa que ela se mova de novo. Escreva assim: pig.freeze()",
        move_to:
          "Manda a criatura andar até o ponto (x, y, z); com wait=True o programa espera ela chegar. Escreva assim: pig.move_to(x, y, z, wait=True)",
        remove: "Tira a criatura do mundo. Escreva assim: pig.remove()",
        is_alive:
          "Diz se a criatura ainda está lá: False se ela morreu, foi removida ou está longe. Escreva assim: if pig.is_alive():",
      },
    },
    Pos: {
      summary: "Um ponto do mundo: coordenadas x, y, z e para onde o jogador olha.",
      params: {
        x: "coordenada x",
        y: "altura y",
        z: "coordenada z",
        yaw: "giro para os lados, em graus",
        pitch: "inclinação para cima e para baixo, em graus",
      },
      members: {
        x: "coordenada x",
        y: "altura y",
        z: "coordenada z",
        yaw: "giro para os lados, em graus",
        pitch: "inclinação para cima e para baixo, em graus",
        unpack: "devolve (x, y, z, yaw, pitch) para separar em variáveis",
      },
    },
    get_player_pos: {
      summary:
        "Onde está o seu jogador e para onde ele olha. Escreva assim: x, y, z, yaw, pitch = mc.player.get_player_pos()",
    },
    message: {
      summary: "Escreve uma mensagem no chat. Só você vê.",
      params: { text: "o que escrever: texto, número ou qualquer coisa" },
    },
    teleport: {
      summary: "Leva o seu jogador para o ponto (x, y, z).",
      params: { x: "coordenada x", y: "altura y", z: "coordenada z" },
    },
    set_time: {
      summary:
        "Muda a hora do dia só para você; para os outros a hora não muda. O céu fica parado até reset_time().",
      params: {
        time: '"day", "noon", "night", "midnight" ou um número de 0 a 23999: 6000 é meio-dia, 18000 é meia-noite',
      },
    },
    reset_time: { summary: "Volta a hora normal do mundo para você depois de set_time()." },
    set_weather: {
      summary:
        "Muda o tempo só para você; para os outros o tempo não muda. Não existe tempestade só para você.",
      params: { weather: '"clear" — céu limpo ou "rain" — chuva (onde é frio, neve)' },
    },
    reset_weather: { summary: "Volta o tempo normal do mundo para você depois de set_weather()." },
    clear_inventory: {
      summary:
        "Tira itens do seu inventário, a armadura também: tudo ou só um item. Devolve quantos foram tirados.",
      params: { item: 'que item tirar, por exemplo "dirt"; sem ele, tudo' },
    },
    get_inventory: {
      summary:
        'O que tem no seu inventário, a armadura também: um dicionário «item → quantos», por exemplo {"diamond": 3}. ' +
        'Quantos diamantes: mc.player.get_inventory().get("diamond", 0)',
    },
    get_xp: {
      summary: "O seu nível de experiência: o número verde acima da barra de itens, um número inteiro.",
    },
    add_xp: {
      summary:
        "Dá níveis de experiência para você, como /xp add. Um número negativo tira; o nível não fica abaixo de 0.",
      params: { levels: "quantos níveis, de -100 a 100" },
    },
    effect: {
      summary: "Põe em você um efeito de poção, como /effect give: velocidade, super pulo, visão noturna…",
      params: {
        effect: 'que efeito, por exemplo "speed", "jump_boost" ou "night_vision"',
        seconds: "quantos segundos, de 1 a 300",
        level: "nível de 1 a 5; 1 é como numa poção comum",
      },
    },
    clear_effects: {
      summary: "Tira de você os efeitos de poção: todos ou só um. Devolve quantos foram tirados.",
      params: { effect: 'que efeito tirar, por exemplo "levitation"; sem ele, todos' },
    },
    give: {
      summary:
        "Coloca itens no seu inventário; o que não couber cai aos seus pés. Blocos de comando, portais e ovos de geração não.",
      params: {
        item: 'id do item, por exemplo "diamond" ou um bloco "oak_log"',
        count: "quantos, de 1 a 64",
      },
    },
    wait: {
      summary: "Espera quantos segundos você disser. «Parar» interrompe a espera.",
      params: { seconds: "quantos segundos esperar, pode ser com vírgula: 0.5" },
    },
    play_sound: {
      summary: "Toca um som no ponto (x, y, z), como /playsound. Jogadores até 16 blocos ouvem.",
      params: {
        x: "coordenada x",
        y: "altura y",
        z: "coordenada z",
        sound: 'que som, por exemplo "entity.cat.ambient" ou "block.note_block.harp"',
        volume: "volume de 0 a 1",
        pitch: "tom de 0.5 (grave) a 2 (agudo), 1 é o som normal",
        world: "nome do mundo; sem ele, o mundo principal",
      },
    },
    spawn_particle: {
      summary: "Mostra partículas no ponto (x, y, z), como /particle. Todos por perto veem.",
      params: {
        x: "coordenada x",
        y: "altura y",
        z: "coordenada z",
        particle: 'que partículas, por exemplo "heart", "flame" ou "note"',
        count: "quantas, de 1 a 100",
        spread: "por quantos blocos se espalham, de 0 a 5",
        world: "nome do mundo; sem ele, o mundo principal",
      },
    },
    drop_item: {
      summary:
        "Joga itens no ponto (x, y, z): ficam no meio do bloco e qualquer um pode pegar. Blocos de comando, portais e ovos de geração não.",
      params: {
        x: "coordenada x",
        y: "altura y",
        z: "coordenada z",
        item: 'id do item, por exemplo "apple" ou um bloco "torch"',
        count: "quantos, de 1 a 64",
        world: "nome do mundo; sem ele, o mundo principal",
      },
    },
    fill: {
      summary: "Enche de blocos a caixa entre dois cantos. Os cantos também são preenchidos.",
      params: {
        x1: "x do primeiro canto",
        y1: "y do primeiro canto",
        z1: "z do primeiro canto",
        x2: "x do segundo canto",
        y2: "y do segundo canto",
        z2: "z do segundo canto",
        block: 'qual bloco, por exemplo "glass"',
        mode: '"hollow" — só paredes, vazio por dentro; "outline" — só paredes; "keep" — só no ar',
        world: "nome do mundo; sem ele, o mundo principal",
      },
    },
    get_block: {
      summary: 'Descobre qual bloco está no ponto (x, y, z). Devolve o nome, por exemplo "grass_block".',
      params: {
        x: "coordenada x",
        y: "altura y",
        z: "coordenada z",
        world: "nome do mundo; sem ele, o mundo principal",
      },
    },
    place: {
      summary: "Coloca um bloco no ponto (x, y, z). Coordenadas com vírgula são arredondadas para baixo.",
      params: {
        x: "coordenada x",
        y: "altura y",
        z: "coordenada z",
        block: 'qual bloco, por exemplo "stone" ou "oak_planks"',
        mode: '"replace" — trocar; "destroy" — quebrar o bloco antigo; "keep" — colocar só no ar',
        world: "nome do mundo; sem ele, o mundo principal",
      },
    },
    place_many: {
      summary:
        "Coloca muitos blocos de uma vez — bem mais rápido que place num laço. Primeiro confere a lista inteira: se um bloco estiver errado, não coloca nenhum, e o erro diz o número dele, por exemplo blocks[3].",
      params: {
        blocks: 'lista de blocos [x, y, z, bloco], por exemplo [[0, 64, 0, "stone"], [1, 64, 0, "glass"]]',
        mode: '"replace" — trocar; "destroy" — quebrar os blocos antigos; "keep" — colocar só no ar',
        world: "nome do mundo; sem ele, o mundo principal",
      },
    },
    spawn_entity: {
      summary:
        "Cria uma criatura no ponto (x, y, z): porco, zumbi, cavalo… Devolve a criatura (Entity), um texto com o UUID dela, para achar essa criatura depois.",
      params: {
        x: "coordenada x",
        y: "altura y",
        z: "coordenada z",
        entity: 'qual criatura, por exemplo "pig"',
        name: "nome acima da cabeça; sem ele, sem nome",
        world: "nome do mundo; sem ele, o mundo principal",
      },
    },
    entities_near: {
      summary:
        "Acha as suas criaturas perto do ponto (x, y, z), as mais próximas primeiro. As dos outros e as que o seu código não criou não aparecem. Escreva assim: for pig in mc.entities_near(x, y, z, 10):",
      params: {
        x: "coordenada x",
        y: "altura y",
        z: "coordenada z",
        radius: "até que distância procurar, em blocos; por padrão 16",
        world: "nome do mundo; sem ele, o mundo principal",
      },
    },
  },
});

/** The mc package and its submodules, as `import` and the dot show them. */
export const MC_MODULE_DOCS: Readonly<Record<Locale, Record<string, string>>> = Object.freeze({
  ru: {
    mc: "Модуль Minecraft, он уже подключён: mc.world.place(...), mc.player.message(...). Поставь точку после mc, чтобы увидеть, что в нём есть.",
    errors: "Ошибки Minecraft, которые можно поймать: except mc.errors.OutOfWorldError.",
    models: "Значения, которые возвращают функции.",
    player: "Твой игрок: где он, телепорт, сообщения в чат, своё время суток и погода, предметы.",
    utils: "Помощники, которые не обращаются к миру.",
    world: "Мир: блоки, существа, предметы, частицы и звуки.",
  },
  "pt-br": {
    mc: "Módulo do Minecraft, já está ligado: mc.world.place(...), mc.player.message(...). Ponha um ponto depois de mc para ver o que tem nele.",
    errors: "Erros do Minecraft que dá para pegar: except mc.errors.OutOfWorldError.",
    models: "Valores que as funções devolvem.",
    player:
      "O seu jogador: onde ele está, teleporte, mensagens no chat, a sua hora do dia e o seu tempo, itens.",
    utils: "Ajudantes que não mexem no mundo.",
    world: "O mundo: blocos, criaturas, itens, partículas e sons.",
  },
});

/** Python builtins a student meets first, with a signature to show; the rest come from Jedi. */
export const BUILTIN_SIGNATURES = Object.freeze({
  print: "print(*values, sep=' ', end='\\n')",
  input: "input(prompt='')",
  range: "range(start, stop, step=1)",
  len: "len(obj)",
  int: "int(x)",
  float: "float(x)",
  str: "str(x)",
  bool: "bool(x)",
  list: "list(items)",
  dict: "dict()",
  abs: "abs(x)",
  min: "min(*values)",
  max: "max(*values)",
  round: "round(number, ndigits=None)",
  sum: "sum(items)",
  sorted: "sorted(items, reverse=False)",
  enumerate: "enumerate(items, start=0)",
  type: "type(obj)",
});

export const BUILTIN_DOCS: Readonly<Record<Locale, Record<keyof typeof BUILTIN_SIGNATURES, string>>> =
  Object.freeze({
    ru: {
      print: "Печатает значения в консоль.",
      input: "Ждёт, пока ученик напишет текст, и возвращает его.",
      range: "Числа по порядку: range(5) — это 0, 1, 2, 3, 4. Обычно в цикле for.",
      len: "Длина: сколько букв в тексте или элементов в списке.",
      int: 'Превращает в целое число: int("7") — это 7, int(3.9) — это 3.',
      float: "Превращает в дробное число.",
      str: "Превращает в текст.",
      bool: "Превращает в True или False.",
      list: "Создаёт список.",
      dict: "Создаёт словарь: пары ключ — значение.",
      abs: "Число без минуса: abs(-5) — это 5.",
      min: "Самое маленькое из значений.",
      max: "Самое большое из значений.",
      round: "Округляет число.",
      sum: "Сумма всех чисел списка.",
      sorted: "Возвращает новый список, отсортированный по порядку.",
      enumerate: "Даёт номер и элемент: for i, block in enumerate(blocks).",
      type: "Какого типа значение: int, str, list…",
    },
    "pt-br": {
      print: "Mostra valores no console.",
      input: "Espera o aluno escrever um texto e o devolve.",
      range: "Números em ordem: range(5) é 0, 1, 2, 3, 4. Normalmente num laço for.",
      len: "Tamanho: quantas letras tem o texto ou quantos itens tem a lista.",
      int: 'Transforma em número inteiro: int("7") é 7, int(3.9) é 3.',
      float: "Transforma em número com vírgula.",
      str: "Transforma em texto.",
      bool: "Transforma em True ou False.",
      list: "Cria uma lista.",
      dict: "Cria um dicionário: pares chave — valor.",
      abs: "Número sem o sinal de menos: abs(-5) é 5.",
      min: "O menor dos valores.",
      max: "O maior dos valores.",
      round: "Arredonda um número.",
      sum: "Soma de todos os números da lista.",
      sorted: "Devolve uma lista nova, em ordem.",
      enumerate: "Dá o número e o item: for i, block in enumerate(blocks).",
      type: "De que tipo é o valor: int, str, list…",
    },
  });

/** Python keywords: offered as words, without a description. */
export const KEYWORDS = Object.freeze([
  "False",
  "None",
  "True",
  "and",
  "as",
  "assert",
  "break",
  "class",
  "continue",
  "def",
  "del",
  "elif",
  "else",
  "except",
  "finally",
  "for",
  "from",
  "global",
  "if",
  "import",
  "in",
  "is",
  "lambda",
  "nonlocal",
  "not",
  "or",
  "pass",
  "raise",
  "return",
  "try",
  "while",
  "with",
  "yield",
]);

/** Snippets in Monaco's syntax: $1, $2 are the places Tab moves through, ${1:text} has a default. */
export const SNIPPETS = Object.freeze({
  forRange: { prefix: "for", body: "for ${1:i} in range(${2:10}):\n    ${0:pass}" },
  forEach: { prefix: "for", body: "for ${1:item} in ${2:items}:\n    ${0:pass}" },
  while: { prefix: "while", body: "while ${1:True}:\n    ${0:pass}" },
  if: { prefix: "if", body: "if ${1:condition}:\n    ${0:pass}" },
  ifElse: { prefix: "if", body: "if ${1:condition}:\n    ${2:pass}\nelse:\n    ${0:pass}" },
  def: { prefix: "def", body: "def ${1:name}(${2}):\n    ${0:pass}" },
  tryExcept: {
    prefix: "try",
    body: "try:\n    ${1:pass}\nexcept mc.errors.MinecraftError as error:\n    ${0:print(error)}",
  },
  wall: {
    prefix: "wall",
    body: 'for ${1:x} in range(${2:10}):\n    for ${3:y} in range(${4:5}):\n        mc.world.place(${1:x}, ${3:y} + 64, 0, "${5:stone}")',
  },
});

export const SNIPPET_DOCS: Readonly<Record<Locale, Record<keyof typeof SNIPPETS, string>>> = Object.freeze({
  ru: {
    forRange: "цикл: повторить несколько раз",
    forEach: "цикл: по каждому элементу списка",
    while: "цикл: повторять, пока условие верно",
    if: "если: выполнить, когда условие верно",
    ifElse: "если — иначе",
    def: "своя функция",
    tryExcept: "поймать ошибку Minecraft",
    wall: "построить стену двумя циклами",
  },
  "pt-br": {
    forRange: "laço: repetir algumas vezes",
    forEach: "laço: para cada item da lista",
    while: "laço: repetir enquanto a condição for verdadeira",
    if: "se: fazer quando a condição for verdadeira",
    ifElse: "se — senão",
    def: "função própria",
    tryExcept: "pegar um erro do Minecraft",
    wall: "construir uma parede com dois laços",
  },
});
